import { authenticate, check, hash, hex, parse, publicKey } from './encoding.mjs'
import { summarize } from './economics.mjs'

export function exact(obj, names) {
  check(obj && Object.getPrototypeOf(obj) === Object.prototype &&
    Object.keys(obj).sort().join('\0') === names.split(' ').sort().join('\0'), 'SCHEMA')
}

function integer(n, low, high) {
  check(Number.isSafeInteger(n) && n >= low && n <= high, 'RANGE')
}

export function validatePlan(p) {
  exact(p, 'version experiment instrument policy agent witness market start step count units feeBps')
  check(p.version === 'synthetic-paper-v1', 'VERSION')
  for (const id of [p.experiment, p.instrument]) {
    check(typeof id === 'string' && /^[A-Z0-9._-]{1,48}$/.test(id), 'ID')
  }
  hex(p.policy, 32)
  integer(p.start, 0, 10000000000000)
  integer(p.step, 1, 86400000)
  integer(p.count, 1, 1024)
  integer(p.units, 1, 1000000)
  integer(p.feeBps, 0, 10000)
  check(new Set([p.agent, p.witness, p.market]).size === 3, 'ROLE_REUSE')
  return { agent: publicKey(p.agent), witness: publicKey(p.witness), market: publicKey(p.market) }
}

function validateTape(tape, p) {
  check(Array.isArray(tape) && tape.length === p.count, 'TAPE_COUNT')
  for (const item of tape) {
    exact(item, 'open mid end fundA fundB')
    for (const q of [item.open, item.mid, item.end]) {
      exact(q, 'bid ask bidSize askSize')
      integer(q.bid, 1, 1000000000000)
      integer(q.ask, q.bid, 1000000000000)
      integer(q.bidSize, p.units, 1000000000)
      integer(q.askSize, p.units, 1000000000)
    }
    for (const amount of [item.fundA, item.fundB]) integer(amount, -1000000000, 1000000000)
  }
}

function verifyDecisions(rows, p, id, keys) {
  check(Array.isArray(rows) && rows.length === 2 * p.count, 'ROW_COUNT')
  const events = []
  let prev = id
  for (const [seq, row] of rows.entries()) {
    const slot = Math.floor(seq / 2)
    const review = seq % 2 === 1
    const base = p.start + slot * 6 * p.step
    const cutoff = base + (review ? 3 : 1) * p.step
    const flat = review && ['pass', 'timeout'].includes(rows[seq - 1].action)
    const { action, seen } = row
    const allowed = flat ? ['flat'] : review ? ['exit', 'hold', 'timeout'] :
      ['long', 'short', 'pass', 'timeout']
    check(allowed.includes(action), 'ACTION')
    const header = { id, seq, prev }
    let body
    if (action === 'timeout' || action === 'flat') {
      exact(row, 'action seen witnessSig')
      check(seen === cutoff, 'TIMEOUT_CLOCK')
      events.push(null)
      body = { ...header, action, seen }
    } else {
      exact(row, 'action context salt seen agentSig witnessSig')
      integer(seen, cutoff - p.step, cutoff - 1)
      const commitment = hash('decision', {
        ...header, action, context: hex(row.context, 32), salt: hex(row.salt, 32)
      })
      authenticate(keys.agent, 'agent', { ...header, commitment }, row.agentSig)
      events.push({ ...header, commitment, agentSig: row.agentSig })
      body = { ...header, commitment, agentSig: row.agentSig, seen }
    }
    authenticate(keys.witness, 'receipt', body, row.witnessSig)
    prev = hash('link', { body, witnessSig: row.witnessSig })
  }
  return { last: prev, events }
}

// The two pins must be obtained independently of the untrusted bundle.
// Public example pins are test vectors only. They convey no real-world trust.
export function verifyEpoch(bundleBytes, pinsBytes) {
  return inspectEpoch(bundleBytes, pinsBytes).report
}

// Returns the signed envelopes reconstructed from the disclosed openings.
export function inspectEpoch(bundleBytes, pinsBytes) {
  const b = parse(bundleBytes)
  const pins = parse(pinsBytes)
  exact(pins, 'registration checkpoint')
  exact(b, 'plan rows tape marketSig sealSig')
  const id = hash('plan', b.plan)
  check(id === hex(pins.registration, 32), 'REGISTRATION')
  const keys = validatePlan(b.plan)
  const { last, events } = verifyDecisions(b.rows, b.plan, id, keys)
  validateTape(b.tape, b.plan)
  const prices = hash('tape', { id, tape: b.tape })
  authenticate(keys.market, 'market', { id, prices }, b.marketSig)
  const seal = { id, last, prices, marketSig: b.marketSig }
  authenticate(keys.witness, 'seal', seal, b.sealSig)
  const checkpoint = hash('checkpoint', { seal, sealSig: b.sealSig })
  check(checkpoint === hex(pins.checkpoint, 32), 'CHECKPOINT')
  const report = { registration: id, checkpoint, ...summarize(b.rows, b.tape, b.plan) }
  return { report, events }
}
