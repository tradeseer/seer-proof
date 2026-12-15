# Can a public rollup prove trade-level completeness?

**Status: unresolved for live accounts.** This note describes a feasibility study. No adapter, account sync or live verification is included.

## An information-theoretic obstruction

Take an account with unchanged deposits and withdrawals and a flat position at the start and end of a reporting interval. Consider two possible sequences of net changes in a toy ledger.

| Ledger | First closed trade | Second closed trade | Net | Winning trades | Intermediate drawdown |
| --- | ---: | ---: | ---: | ---: | ---: |
| A | −10 | +15 | +5 | 1/2 | 10 |
| B | +2 | +3 | +5 | 2/2 | 0 |

An observer of only the net change sees +5 in both cases. Endpoints alone cannot identify win rate, intermediate drawdown, order or management quality. This is a counterexample to an inference from aggregates. It does not assert these two paths have identical full rollup commitments or that a venue accepts an invalid transition.

## Lighter as a case study

The [protocol whitepaper, pp. 4–5](https://assets.lighter.xyz/whitepaper.pdf#page=4) describes aggregating relevant account-state updates within a batch and publishing compressed data sufficient to reconstruct holdings for an escape mechanism. That statement does not by itself supply a complete ordered list of executions for a designated financial agent.

Additional observation surfaces exist in the upstream Python client.

| Evidence | Possible use | Remaining issue |
| --- | --- | --- |
| [Trade objects](https://github.com/elliottech/lighter-python/blob/main/docs/Trade.md) | Trade identifier, transaction hash, market, size, price, participant side, block height, timestamp and fee fields | A transaction may contain multiple fills. No contiguous per-account numbering assumption follows from a trade ID. |
| [Position funding](https://github.com/elliottech/lighter-python/blob/main/docs/PositionFunding.md) | Reconstruct periodic cash flows separately | Resolve units, sign, account scope, accrual boundary and overlap with net P&L fields. |
| [Account endpoints](https://github.com/elliottech/lighter-python/blob/main/docs/AccountApi.md) | Reconcile account equity, positions and reported P&L | Reconciliation is necessary and insufficient for path uniqueness. |
| [Order endpoints](https://github.com/elliottech/lighter-python/blob/main/docs/OrderApi.md) | Compare active, inactive and executed orders | A canceled order, rejected intent and abstention require distinct evidence. |

The SDK links track upstream main. An implementation must pin a concrete API revision and deployment. This survey does not assume identical data availability, contracts, retention or finality on any other chain.

## Proposed read-only pilot

1. **Register the scope.** Pin deployment, chain, market namespace, account and subaccount set, observation interval, confirmation policy, authorized writers, instrument multipliers and collateral unit. Require an isolated account or explicit external/manual action labels. Wallet ownership cannot imply exclusive policy control.
2. **Capture original bytes.** Record independently observed gateway requests and responses with sequence, provider timestamp, observer receipt time, pagination cursor, snapshot boundary and evidence digest. Keep authentication data out of public artifacts. Test replay under truncation, duplicate pages, late corrections, reconnects and empty responses.
3. **Prove the stopping condition.** Seek an authenticated range commitment, finalized sequence or equivalent coverage statement. Record discrepancies between venue tape and independent witness. An empty page on its own is insufficient. A provider with undocumented retention cannot support unrestricted historical claims.
4. **Reconcile.** In one collateral unit, compute $E_1-E_0-\mathrm{netInflows}$ and compare to independently reconstructed realized cash flows, inventory mark changes, signed funding, interest, rebates, penalties and fees. Include cross-account transfers. Pin the mark source and rounding convention. Eliminate double counting of fees embedded in net fields. For time-weighted returns split at external cash flows and geometrically link subperiods. Never add position percentages and label the result an account return.
5. **Map fills to decisions.** Require a pre-existing, unique binding from the witnessed intent to client order identity, venue order identity and all descendant executions. Include liquidation and forced reduction paths. Where attribution fails, report unattributed exposure and decline agent-specific performance claims.
6. **Publish the weakest justified claim.** Distinguish observed event consistency, endpoint reconciliation, authenticated range coverage and decision attribution. A successful lower tier cannot promote evidence into a higher tier.

## Stop conditions

If two admissible histories pass the evidence checks with different target metrics, withhold that metric. If only periodic balances are authenticated, restrict the claim to an explicitly scoped balance change after verified flows. If private pages are necessary and no safe source authentication exists, keep the already-released paper research profile. No public release should require user session credentials.
