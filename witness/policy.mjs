import { check, hash, hex, authenticate, publicKey } from '../src/encoding.mjs'
import { exact, validatePlan, inspectEpoch } from '../src/verify.mjs'

export function policy(config) {
  exact(config, 'plan observers profile')
  check(config.profile === 'witness-3-of-4-v1', 'PROFILE')
  const { plan, observers } = config
  validatePlan(plan)
  check(Array.isArray(observers) && observers.length === 4, 'ROSTER')
  const occupied = [plan.agent, plan.market, plan.witness]
  for (const [i, pub] of observers.entries()) {
    hex(pub, 32)
    check(!occupied.includes(pub) && (!i || observers[i - 1] < pub), 'ROSTER')
  }
  return {
    registration: hash('plan', plan), scope: hash('observer/policy', config),
    total: 2 * plan.count, end: plan.start + (6 * plan.count - 1) * plan.step,
    plan, observers
  }
}

export function windowFor(p, seq) {
  check(Number.isSafeInteger(seq) && seq >= 0 && seq < p.total, 'SEQUENCE')
  const { start, step } = p.plan
  const from = start + (6 * Math.floor(seq / 2) + 2 * (seq % 2)) * step
  return { from, until: from + step }
}

export function eventHash(event) {
  return event === null ? 'absent' : hash('observer/event', event)
}

export function validateSubmission(p, event) {
  exact(event, 'id seq prev commitment agentSig')
  const { id, seq, prev, commitment, agentSig } = event
  check(id === p.registration, 'REGISTRATION')
  const interval = windowFor(p, seq)
  hex(prev, 32)
  hex(commitment, 32)
  authenticate(publicKey(p.plan.agent), 'agent', { id, seq, prev, commitment }, agentSig)
  return interval
}

export function inspect(p, bytes, pins) {
  const { report, events } = inspectEpoch(bytes, pins)
  check(report.registration === p.registration, 'REGISTRATION')
  return { report, digests: events.map(eventHash) }
}

// Sequence -1 registers the observer. Sequence total binds the terminal seal.
// Each row has an independent signature so a retained partial export can be
// audited even if the publisher never opens the commitments.
export function checkJournal(p, log) {
  exact(log, 'pub receipts')
  check(p.observers.includes(log.pub), 'UNTRUSTED')
  check(Array.isArray(log.receipts) && log.receipts.length >= 1 &&
    log.receipts.length <= p.total + 2, 'JOURNAL_SIZE')
  const key = publicKey(log.pub)
  let previous = 0
  for (const [i, receipt] of log.receipts.entries()) {
    exact(receipt, 'seq value time sig')
    const { seq, value, time, sig } = receipt
    check(seq === i - 1, 'JOURNAL_SEQUENCE')
    check(Number.isSafeInteger(time) && time >= previous, 'CLOCK')
    previous = time
    const body = { scope: p.scope, pub: log.pub, seq, value, time }
    authenticate(key, 'observer/vote', body, sig)
    if (seq === -1) {
      check(value === p.registration && time < p.plan.start, 'ENROLLMENT')
    } else if (seq === p.total) {
      hex(value, 32)
      check(time >= p.end, 'EARLY_SEAL')
    } else {
      const { from, until } = windowFor(p, seq)
      if (value === 'absent') check(time >= until, 'EARLY_ABSENCE')
      else {
        hex(value, 32)
        check(time >= from && time < until, 'WINDOW')
      }
    }
  }
}

export function reconcile(p, log, opened) {
  checkJournal(p, log)
  check(log.receipts.length >= p.total + 1, 'INCOMPLETE')
  for (const [i, expected] of opened.digests.entries()) {
    check(log.receipts[i + 1].value === expected, 'OBSERVATION_MISMATCH')
  }
}

// Caller supplies the independently trusted roster and plan, never the issuer.
// A certificate consists of three or four complete, distinct signed journals.
export function audit(config, logs, bundleBytes, pinsBytes) {
  const p = policy(config)
  check(Array.isArray(logs) && logs.length >= 3 && logs.length <= 4, 'QUORUM')
  const opened = inspect(p, bundleBytes, pinsBytes)
  const voters = new Set()
  for (const log of logs) {
    check(!voters.has(log.pub), 'DUPLICATE_VOTER')
    voters.add(log.pub)
    reconcile(p, log, opened)
    check(log.receipts.length === p.total + 2, 'UNSEALED')
    check(log.receipts.at(-1).value === opened.report.checkpoint, 'SEAL_MISMATCH')
  }
  const missed = opened.report.slots.flatMap(({ i, entry, review }) =>
    [entry, review].flatMap((a, j) => a === 'timeout' ? [2 * i + j] : []))
  const evidence = { scope: p.scope, voters: [...voters].sort(), missed }
  if (missed.length) return { ...evidence, status: 'WITHHELD' }
  return { ...evidence, status: 'WITNESSED_PAPER', report: opened.report }
}

// An observer can run this even if the publisher refuses to supply a bundle.
// Group whole histories by their vector of values, excluding observer clocks.
export function inventory(config, logs) {
  const p = policy(config)
  check(Array.isArray(logs) && logs.length <= 4, 'JOURNAL_COUNT')
  const seen = new Set(), groups = new Map()
  for (const log of logs) {
    checkJournal(p, log)
    check(!seen.has(log.pub), 'DUPLICATE_VOTER')
    seen.add(log.pub)
    const values = log.receipts.map(r => r.value)
    const key = hash('observer/history', values)
    if (!groups.has(key)) groups.set(key, {key, votes:0, records:values.length - 1})
    groups.get(key).votes++
  }
  const histories = [...groups.values()]
  const sealed = histories.some(h => h.records === p.total + 1 && h.votes >= 3)
  return {
    scope:p.scope, observers:seen.size, histories,
    status: sealed ? 'AWAITING_OPENINGS' : 'NO_SEAL_QUORUM'
  }
}

// A sender can keep just one opaque envelope and its per-observer votes.
// This separate path never requires final cooperation from the observers.
export function verifyDelivery(config, certificate) {
  const p = policy(config)
  exact(certificate, 'event votes')
  const { event, votes } = certificate
  const { from, until } = validateSubmission(p, event)
  check(Array.isArray(votes) && votes.length >= 3 && votes.length <= 4, 'QUORUM')
  const value = eventHash(event)
  const voters = new Set()
  for (const vote of votes) {
    exact(vote, 'pub seq value time sig')
    const { pub, seq, time, sig } = vote
    check(p.observers.includes(pub) && !voters.has(pub), 'DELIVERY_VOTER')
    voters.add(pub)
    check(seq === event.seq && vote.value === value, 'DELIVERY_VALUE')
    check(Number.isSafeInteger(time) && time >= from && time < until, 'WINDOW')
    authenticate(publicKey(pub), 'observer/vote', {scope:p.scope, pub, seq, value, time}, sig)
  }
  return { scope:p.scope, seq:event.seq, value, voters:[...voters].sort() }
}

export function challenge(config, certificate, bundleBytes, pinsBytes) {
  const proof = verifyDelivery(config, certificate)
  const opened = inspect(policy(config), bundleBytes, pinsBytes)
  const claimed = opened.digests[proof.seq]
  const status = claimed === proof.value ? 'MATCH' : 'CONTRADICTION'
  return { ...proof, claimed, checkpoint:opened.report.checkpoint, status }
}
