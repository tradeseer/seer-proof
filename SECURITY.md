# Security and evidence boundaries

This repository is an offline research artifact. The original v0.1 issuer keys are publicly derivable. The v0.2 observers generate fresh disposable keys. Treat the fixture as untrusted outside reproducibility testing. Never import a wallet, exchange credential, provider key, private model trace or customer record. The example issuer deliberately creates conflicting histories for a negative control.

## Witness overlay v0.2

The [independent witness protocol](docs/witnessing.md) adds four observer processes with one durable vote per index. Three matching votes are required. The verifier trusts an externally provisioned roster, sufficient direct capture, valid role keys and at most one equivocating observer. Neither multiple processes nor unique keys prove administrative independence. For a registered index, an independently retained certificate can expose a substituted decision without access to the publisher’s original pins.

The worker accepts local administrative commands over standard input. Run only on trusted local inputs, in a fresh private directory outside the checkout. The SQLite database includes a disposable unencrypted private key. Never publish it. The example uses an experimental Node SQLite API. A compromised host, restored database, manipulated clock or copied signing identity can defeat a witness. The local demo uses a common host. Its event generator knows the entire synthetic tape in advance.

A publisher can withhold an entire bundle, force missing observations or bypass the registered channel. The inventory can report insufficient evidence when the expected cohort is already known. It cannot discover an unknown cohort. A valid signed pass and an unrelated trade executed elsewhere remain observationally compatible. Neither inference authorship nor completeness across venues follows from this protocol.

## Base profile trust assumptions

* A relying party obtains the expected plan digest before outcomes, tracks the experiment's unique identity, and obtains an independent terminal digest after settlement. If the same publisher supplies these pins together with the data, the result is a consistency check only.
* The relying party provisions distinct, honestly generated, valid prime-order Ed25519 keys and assigns their roles. The code checks distinct encodings and delegates verification to Node's crypto provider. Separate keys alone do not ensure separate organizations or correct key generation. Malicious key enrollment, revocation and key rotation are outside the profile.
* A trusted, synchronized witness acknowledges exactly one ordered action per window or records its nonreceipt. An honest observer reports the stipulated tape and funding intervals. The verifier checks signed assertions within the prescribed windows. It has no authenticated external clock, publication timestamp or browser-to-venue provenance.
* We assume SHA-256 collision and second-preimage resistance for the committed objects, and signature unforgeability with uncompromised keys. This experimental format has no independent security audit or formal cryptographic reduction.

## Threat matrix

| Failure | Local behavior | Residual risk |
| --- | --- | --- |
| Edited evidence digest, choice or observation time | Signature or window rejection | An actor can sign a false context reference |
| Deleted tail or skipped pass | Registered cardinality mismatch | Missing entire experiments need an external registry |
| Same-size splice or reordering | Position-bound chain or time rejection | Separate, validly signed forks require a canonical checkpoint |
| Changed fee, schedule, policy ID or keys | Pinned registration mismatch | Operator can pre-register multiple experiments |
| Repriced quote or changed funding | Signed tape fails | A dishonest observer can sign fabricated prices |
| Missing depth even on a flat slot | Whole epoch rejected | Rejection itself becomes a selection channel if failed epochs disappear |
| Fabricated timeout | Accepted if witnessed and canonically sealed | An independent gateway receipt and dispute process are required |
| Valid trace for unauthorized or manual actions | Possible | Signing identifies control of a key. Model provenance needs separate evidence |
| Proprietary inference data | Excluded from example | Openings disclose actions and timing. Hashes of low-entropy inputs are guessable |

## A limit on completeness

Let $U$ be the set of real actions and $f$ the observation function. Suppose that a hidden action $a$ outside the gateway leaves $f(U)=f(U\cup\lbrace a\rbrace)$. Any verifier given only $f$, its signatures and commitments has identical input distributions in both worlds. It cannot distinguish them above chance under equal priors. Hashing or proving a predicate over $f$ preserves this ambiguity. A second observation source must distinguish those worlds before a stronger claim becomes possible.

Within one registered epoch, an accepted bundle has exactly two transitions per opportunity with the required order, salt openings, action domains and time assertions. Given a fixed checkpoint, a distinct accepted transcript must preserve the digest of the seal. Trace the first differing committed object backward from the seal through its market digest and final link. Under the encoding and collision assumptions, this binds every covered row. This is an argument about data binding. It says nothing about off-path events, factual accuracy or policy quality.

## Negative controls

`node research/omissions.mjs` constructs two self-consistent histories using the public demonstration keys. Their registration hashes match. Against its own terminal digest, each verifies. Against the other digest, each should fail. This demonstrates why authenticating the pin path is a protocol requirement. The reported exhaustive test covers order-preserving row deletions only. It cannot exhaust every forgery or adversary.

The CLI expects bounded regular local files in a trusted filesystem. It does not expose a server. Avoid processing arbitrary paths or network-provided payloads outside a resource-bounded sandbox. No production authorization, trade execution or token custody is implemented.

## Reporting

Send a minimal synthetic counterexample through GitHub private vulnerability reporting if enabled. Otherwise use a public issue to request a private contact channel without disclosing sensitive details. For disagreements about estimands, sampling or methodology, a reproducible public research issue is appropriate.
