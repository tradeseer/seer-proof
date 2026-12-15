import { fileURLToPath } from 'node:url'
import { readFileSync } from 'node:fs'
import { verifyEpoch } from '../src/verify.mjs'
import { pack, issue, scenario } from './fixture.mjs'
import { heading, gold, mint, coral, muted, usd } from './terminal.mjs'

const read = file => readFileSync(new URL('../examples/' + file, import.meta.url))

function subset(data, keep) {
  return {
    ...data,
    rows: data.rows.filter((_, i) => keep(Math.floor(i / 2))),
    tape: data.tape.filter((_, i) => keep(i))
  }
}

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
    try {
      verifyEpoch(pack(subset(data, keep)), pins)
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

function omit(label) {
  const bundle = read('epoch.json')
  const pins = read('pins.json')
  const report = verifyEpoch(bundle, pins)
  const slot = report.slots.find(s => String(s.i + 1) === label)
  if (!slot) {
    console.error('Expected a slot number from 1 to ' + report.opportunities)
    process.exitCode = 2
    return
  }
  const changed = subset(JSON.parse(bundle), i => i !== slot.i)
  const selected = BigInt(report.net.agent) - BigInt(slot.agent)
  console.log(heading('  SEER PROOF') + muted('  /  synthetic replay'))
  console.log('  All slots             ' + usd(report.net.agent) + ' USD')
  console.log('  Without slot ' + gold(label.padEnd(2)) + '       ' + usd(selected) + ' USD')
  try {
    verifyEpoch(pack(changed), pins)
  } catch (error) {
    if (error.message !== 'ROW_COUNT') throw error
    console.log(coral('  REJECTED') + '   ' + changed.tape.length + '/' + report.opportunities +
      ' slots   ' + muted(error.message))
    console.log()
    return
  }
  throw Error('Shortened record unexpectedly accepted')
}

function summary() {
  const result = experiment()
  const count = n => n.toLocaleString('en-US').padStart(6)
  console.log(heading('  ALL NONEMPTY SUBSETS'))
  console.log('  Records checked         ' + count(result.nonemptySubsets))
  console.log('  Profitable              ' + gold(count(result.profitableSubsets)))
  console.log('  Accepted                ' + mint(count(result.accepted)))
  console.log('  Accepted after deletion ' + mint(count(result.acceptedTrimmed)))
}

if (import.meta.main || process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv[2] === '--omit') omit(process.argv[3])
  else if (process.argv[2] === '--summary') summary()
  else console.log(JSON.stringify(experiment(), null, 2))
}
