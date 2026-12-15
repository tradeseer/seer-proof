// Public, deterministic TEST ONLY key material. No production key path.
import { createPrivateKey, createPublicKey, sign } from 'node:crypto'
import { canonical, frame, hash } from '../src/encoding.mjs'

export function pack(obj) {
  return Buffer.from(canonical(obj) + '\n')
}

function role(name) {
  const seed = hash('public-test-seed', name)
  const key = createPrivateKey({
    key: Buffer.from('302e020100300506032b657004220420' + seed, 'hex'),
    format: 'der', type: 'pkcs8'
  })
  return {
    raw: createPublicKey(key).export({ format: 'der', type: 'spki' }).subarray(-32).toString('hex'),
    sign: (tag, body) => sign(null, frame(tag, body), key).toString('hex')
  }
}

const agent = role('agent')
const market = role('market')
const witness = role('witness')

export function scenario() {
  const cases = [
    ['long', 'exit', 3, -5], ['short', 'hold', -1, -4],
    ['long', 'hold', -2, -7], ['pass', 'flat', 2, 10],
    ['timeout', 'flat', -1, -4], ['short', 'exit', 2, -6],
    ['long', 'exit', -1, -6], ['short', 'hold', 1, 3],
    ['pass', 'flat', -3, -8], ['long', 'timeout', 4, 1],
    ['short', 'exit', -2, -1], ['long', 'hold', 1, -2]
  ]
  const plan = {
    version: 'synthetic-paper-v1', experiment: 'SEER-001', instrument: 'SYNTH-USD',
    agent: agent.raw, market: market.raw, witness: witness.raw,
    policy: hash('demo-policy', 'scripted financial agent v1'),
    units: 1, feeBps: 5, count: cases.length, start: 0, step: 1000
  }
  function book(d) {
    const price = (100 + d) * 1000000
    return { bid: price - 10000, ask: price + 10000, bidSize: 10, askSize: 10 }
  }
  const tape = cases.map(([, , mid, end], i) => ({
    open: book(0), mid: book(mid), end: book(end),
    fundA: i % 2 ? -5000 : 5000, fundB: 2000
  }))
  const rows = cases.flatMap(([entry, review], i) =>
    [entry, review].map((action, j) => ({
      action, seen: (6 * i + 2 * j + 1) * plan.step -
        (['timeout', 'flat'].includes(action) ? 0 : 100)
    })))
  return { plan, tape, rows }
}

// An independent producer of test transcripts, including malformed scenarios.
// No verifier code is called here.
export function issue({ plan, tape, rows } = scenario()) {
  const id = hash('plan', plan)
  let prev = id
  const receipts = rows.map(({ action, seen }, seq) => {
    const header = { id, seq, prev }
    let body, reveal
    if (action === 'flat' || action === 'timeout') {
      body = { ...header, action, seen }
      reveal = { action, seen }
    } else {
      const salt = hash('public-test-salt', seq)
      const context = hash('public-test-context', seq)
      const commitment = hash('decision', { ...header, action, context, salt })
      const agentSig = agent.sign('agent', { ...header, commitment })
      body = { ...header, commitment, agentSig, seen }
      reveal = { action, context, salt, seen, agentSig }
    }
    const witnessSig = witness.sign('receipt', body)
    prev = hash('link', { body, witnessSig })
    return { ...reveal, witnessSig }
  })
  const prices = hash('tape', { id, tape })
  const marketSig = market.sign('market', { id, prices })
  const seal = { id, last: prev, prices, marketSig }
  const sealSig = witness.sign('seal', seal)
  const checkpoint = hash('checkpoint', { seal, sealSig })
  return {
    bundle: { plan, rows: receipts, tape, marketSig, sealSig },
    pins: { registration: id, checkpoint }
  }
}
