import test from 'node:test'
import assert from 'node:assert/strict'
import { pnl } from '../src/economics.mjs'
import { verifyEpoch } from '../src/verify.mjs'
import { issue, pack, scenario } from '../research/fixture.mjs'
import { experiment } from '../research/omissions.mjs'

const simple = {
  open: { bid: 100, ask: 102 }, mid: {bid: 91, ask: 92},
  end: {bid: 103, ask: 105}, fundA: 1, fundB: -2
}
const p = { feeBps: 1, units: 2 }

test('round up once per leg, spread and signed funding', () => {
  assert.equal(pnl(simple, 'long', 'exit', p), -26n)
  assert.equal(pnl(simple, 'short', 'exit', p), 16n)
  assert.equal(pnl(simple, 'long', 'hold', p), 2n)
  assert.equal(pnl(simple, 'short', 'hold', p), -14n)
  assert.equal(pnl(simple, 'long', 'timeout', p), 2n)
  assert.equal(pnl(simple, 'pass', 'flat', p), 0n)
})

test('constant prices still pay two spreads across opposite trades', () => {
  const t = { ...simple, end: simple.open, fundB: -1 }
  for (const side of ['long', 'short']) {
    assert.equal(pnl(t, side, 'hold', {units: 1, feeBps: 0}), -2n)
  }
})

test('exact arithmetic well above safe floating point integers', () => {
  const hi = 1000000000000
  const t = { ...simple, end: { bid: hi, ask: hi } }
  assert.equal(pnl(t, 'long', 'hold', {units: 1000000, feeBps: 0}), 999999999899000000n)
})

test('all admissible action paths, integer accounting and telescoping attribution', () => {
  const paths = [
    ['long','hold'], ['long','timeout'], ['long','exit'],
    ['short','hold'], ['short','timeout'], ['short','exit'],
    ['pass','flat'], ['timeout','flat']
  ]
  for (const [entry, review] of paths) {
    const d = scenario()
    d.plan.count = 1
    d.rows = [entry, review].map((action, i) => ({
      action, seen: 1000 + 2000 * i - (['flat','timeout'].includes(action) ? 0 : 1)
    }))
    d.tape = [d.tape[0]]
    const {bundle, pins} = issue(d)
    const r = verifyEpoch(pack(bundle), pack(pins))
    const {agent, alwaysLong, direction, participation, management} = r.net
    assert.equal(BigInt(agent) - BigInt(alwaysLong),
      BigInt(participation) + BigInt(direction) + BigInt(management))
    assert.equal(r.wins + r.losses + r.breakeven + r.passes + r.missedEntry, 1)
    if (review !== 'exit') assert.equal(management, '0')
  }
})

test('all proper nonempty subsets fail with fixed pins', () => {
  const r = experiment()
  assert.equal(r.nonemptySubsets, 4095)
  assert.equal(r.accepted, 1)
  assert.equal(r.acceptedTrimmed, 0)
  assert.equal(r.profitableSubsets, 1192)
  assert.equal(r.distinctProfitableTradeSets, 149)
  assert.equal(r.maxSelectedMicroUSD, '9521000')
})

test('two different paths can have the same endpoints and net cash flow', () => {
  const a = [-10, 15], b = [2, 3]
  const net = path => path.reduce((x, y) => x + y, 0)
  assert.equal(net(a), net(b))
  assert.notEqual(a.filter(x => x > 0).length, b.filter(x => x > 0).length)
})

test('tight sensitivity bounds match independent enumeration at every deletion count', async () => {
  const { sensitivity } = await import('../research/sensitivity.mjs')
  const { bundle, pins } = issue()
  const { slots } = verifyEpoch(pack(bundle), pack(pins))
  const bounds = sensitivity()
  for (const key of ['agent','management']) {
    const groups = slots.map(() => [])
    for (let mask = 1; mask < 2 ** slots.length; mask++) {
      const chosen = slots.filter(s => mask & (1 << s.i))
      groups[slots.length - chosen.length].push(chosen.reduce((t, s) => t + Number(s[key]), 0))
    }
    for (const {removed, min, max} of bounds[key]) {
      assert.equal(String(Math.min(...groups[removed])), min)
      assert.equal(String(Math.max(...groups[removed])), max)
    }
  }
})

test('integer envelope for future constrained replay covers extreme cash flows', async () => {
  const {ranges} = await import('../research/ranges.mjs')
  const b = ranges()
  assert.equal(b.feeDividend.signedBits,75)
  assert.equal(b.contrast.signedBits,74)
  for (const {absBound, signedBits} of Object.values(b)) {
    assert.ok(BigInt(absBound) < 2n ** BigInt(signedBits-1))
    assert.ok(signedBits <= 80)
  }
  const low = {bid:1,ask:1}
  const high = {bid:10**12,ask:10**12}
  for (const open of [low, high]) for (const end of [low, high]) {
    for (const side of ['long','short']) for (const fundA of [-1e9,1e9]) {
      const amount = pnl({open,end,fundA,fundB:fundA},side,'hold',{units:1e6,feeBps:10000})
      assert.ok(amount >= -BigInt(b.slot.absBound) && amount <= BigInt(b.slot.absBound))
    }
  }
})
