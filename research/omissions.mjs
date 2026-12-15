import { fileURLToPath } from 'node:url'
import { readFileSync } from 'node:fs'
import { verifyEpoch } from '../src/verify.mjs'
import { pack, issue, scenario } from './fixture.mjs'

const read = file => readFileSync(new URL('../examples/' + file, import.meta.url))

export function experiment() {
  const bundle = read('epoch.json')
  const pins = read('pins.json')
  const result = verifyEpoch(bundle, pins)
  const data = JSON.parse(bundle)
  const n = result.opportunities
  if (n > 16) throw new Error('Experiment is restricted to small fixture sets')
  const selected = new Set()
  let profitable = 0, accepted = 0, acceptedTrimmed = 0
  let best = 0n, worst = 0n
  for (let mask = 1; mask < 2 ** n; mask++) {
    const keep = i => Boolean(mask & (1 << i))
    let net = 0n
    const trades = []
    for (const slot of result.slots.filter(s => keep(s.i))) {
      net += BigInt(slot.agent)
      if (['long', 'short'].includes(slot.entry)) trades.push(slot.i)
    }
    if (net > 0n) {
      profitable++
      selected.add(trades.join(','))
    }
    if (net > best) best = net
    if (net < worst) worst = net
    const subset = {
      ...data,
      rows: data.rows.filter((_, i) => keep(Math.floor(i / 2))),
      tape: data.tape.filter((_, i) => keep(i))
    }
    try {
      verifyEpoch(pack(subset), pins)
      accepted++
      if (mask !== 2 ** n - 1) acceptedTrimmed++
    } catch (error) {
      // Exactly this invariant should fail for all proper subsets.
      if (error.message !== 'ROW_COUNT') throw error
    }
  }

  // Model full role collusion. Same registration, alternate signed history.
  const alt = scenario()
  alt.rows[4].action = 'short'
  const other = issue(alt)
  const bytes = pack(other.bundle)
  const fork = verifyEpoch(bytes, pack(other.pins))
  let rejected = false
  try {
    verifyEpoch(bytes, pins)
  } catch (error) {
    if (error.message !== 'CHECKPOINT') throw error
    rejected = true
  }
  return {
    nonemptySubsets: 2 ** n - 1, profitableSubsets: profitable,
    distinctProfitableTradeSets: selected.size,
    maxSelectedMicroUSD: String(best), minSelectedMicroUSD: String(worst),
    fullMicroUSD: result.net.agent, accepted, acceptedTrimmed,
    alternateHistory: {
      sameRegistration: result.registration === fork.registration,
      selfSuppliedPinsMicroUSD: fork.net.agent,
      rejectedWithOriginalPins: rejected
    }
  }
}

if (import.meta.main || process.argv[1] === fileURLToPath(import.meta.url)) {
  console.log(JSON.stringify(experiment(), null, 2))
}
