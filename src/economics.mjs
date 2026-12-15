// Financial amounts use integer microdollars. Positive funding is paid
// by longs. Fees are rounded up independently on each executed leg.
export function pnl(tape, side, exit, plan) {
  if (side === 'pass' || side === 'timeout') return 0n
  const long = side === 'long'
  const sign = long ? 1n : -1n
  const early = exit === 'exit'
  const entryPrice = BigInt(tape.open[long ? 'ask' : 'bid'])
  const exitPrice = BigInt(tape[early ? 'mid' : 'end'][long ? 'bid' : 'ask'])
  const q = BigInt(plan.units)
  const fee = price => (price * q * BigInt(plan.feeBps) + 9999n) / 10000n
  const funding = BigInt(tape.fundA) + (early ? 0n : BigInt(tape.fundB))
  return sign * q * (exitPrice - entryPrice - funding) - fee(entryPrice) - fee(exitPrice)
}

export function summarize(rows, tape, plan) {
  const totals = { agent: 0n, hold: 0n, alwaysLong: 0n, alwaysShort: 0n,
    management: 0n, direction: 0n, participation: 0n }
  let trades = 0, passes = 0, missedEntry = 0, missedReview = 0
  let wins = 0, losses = 0, exits = 0, peak = 0n, drawdown = 0n
  const slots = tape.map((prices, i) => {
    const entry = rows[2 * i].action
    const review = rows[2 * i + 1].action
    const active = entry === 'long' || entry === 'short'
    if (active) trades++
    if (entry === 'pass') passes++
    if (entry === 'timeout') missedEntry++
    if (review === 'timeout') missedReview++
    if (review === 'exit') exits++
    const agent = pnl(prices, entry, review, plan)
    const hold = pnl(prices, entry, 'hold', plan)
    const alwaysLong = pnl(prices, 'long', 'hold', plan)
    const alwaysShort = pnl(prices, 'short', 'hold', plan)
    const selectedLong = active ? alwaysLong : 0n
    const deltas = {
      agent, hold, alwaysLong, alwaysShort, management: agent - hold,
      direction: hold - selectedLong, participation: selectedLong - alwaysLong
    }
    for (const k of Object.keys(totals)) totals[k] += deltas[k]
    if (agent > 0n) wins++
    if (agent < 0n) losses++
    if (totals.agent > peak) peak = totals.agent
    if (peak - totals.agent > drawdown) drawdown = peak - totals.agent
    return { i, entry, review, ...decimal(deltas) }
  })
  return {
    scope: 'synthetic-paper-v1', unit: 'microUSD', opportunities: tape.length,
    trades, wins, losses, breakeven: trades - wins - losses, passes, exits,
    missedEntry, missedReview, net: decimal(totals),
    slotBoundaryDrawdown: String(drawdown), slots
  }
}

function decimal(values) {
  return Object.fromEntries(Object.entries(values).map(([k, v]) => [k, String(v)]))
}
