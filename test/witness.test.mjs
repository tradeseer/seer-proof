import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { initialize, openObserver } from '../witness/store.mjs'
import { audit, policy, inventory, verifyDelivery, challenge } from '../witness/policy.mjs'
import { inspectEpoch } from '../src/verify.mjs'
import { scenario, issue, pack } from '../research/fixture.mjs'
import { enumerate } from '../research/quorum.mjs'

const bytes = x => [pack(x.bundle),pack(x.pins)]
const events = x => inspectEpoch(...bytes(x)).events
const seal = x => ({op:'seal', bundle:pack(x.bundle), pins:pack(x.pins)})
const observe = event => ({op:'observe', event})
const zero = '00'.repeat(32)

function lab(t, mode = 'long') {
  const temp = mkdtempSync(join(tmpdir(), 'seer-lab-'))
  const dirs = [0,1,2,3].map(i => join(temp,String(i)))
  const observers = dirs.map(initialize).sort()
  let now = 5
  const stores = dirs.map(dir => openObserver(dir, () => now))
  t.after(() => {
    stores.forEach(s => s.close())
    rmSync(temp, {recursive:true, force:true})
  })
  const data = scenario()
  data.plan.count = 1
  data.plan.start = 100
  data.tape = [data.tape[2]]
  data.rows = [
    {action:mode, seen:mode === 'timeout' ? 1100 : 800},
    {action:mode === 'long' ? 'hold' : 'flat', seen:mode === 'long' ? 2600 : 3100}
  ]
  const config = {plan:data.plan, observers, profile:'witness-3-of-4-v1'}
  const original = issue(data)
  const alternative = structuredClone(data)
  alternative.rows[0] = {action:'short', seen:800}
  alternative.rows[1] = {action:'hold', seen:2600}
  const fork = issue(alternative)
  const all = command => stores.map(s => s.run(command))
  const enroll = () => all({op:'enroll',config})
  const at = time => { now = time }
  const ingest = () => {
    enroll()
    events(original).forEach((event,i) => {
      at(800 + i * 2000)
      if (event) all(observe(event))
      else all({op:'tick'})
    })
    at(5100)
  }
  function finish() {
    ingest()
    all(seal(original))
    return all({op:'export'})
  }
  return {at, dirs, stores, original, fork, config, all, enroll, ingest, finish,
    reopen: () => openObserver(dirs[0], () => now)}
}

test('quorum intersection model with weakened and overconstrained variants', () => {
  const safe = enumerate(4,3,1)
  assert.equal(safe.branches,80)
  assert.equal(safe.minHonest,1)
  assert.equal(safe.conflicts,0)
  assert.equal(safe.availableWithSilentFaults,true)
  assert.ok(enumerate(4,2,1).conflicts > 0)
  assert.ok(enumerate(4,3,2).conflicts > 0)
  assert.equal(enumerate(4,4,1).availableWithSilentFaults,false)
})

test('all four 3-of-4 subsets work, duplicate signatures never add votes', t => {
  const l = lab(t)
  const logs = l.finish()
  for (const omitted of logs) {
    const result = audit(l.config, logs.filter(x => x !== omitted), ...bytes(l.original))
    assert.equal(result.status,'WITNESSED_PAPER')
    assert.equal(result.report.net.agent,'-7123500')
  }
  assert.throws(() => audit(l.config,logs.slice(0,2),...bytes(l.original)),/QUORUM/)
  assert.throws(() => audit(l.config,[logs[0],logs[0],logs[1]],...bytes(l.original)),/DUPLICATE/)
  assert.throws(() => audit(l.config,logs,...bytes(l.fork)),/OBSERVATION_MISMATCH/)
})

test('receipt locks survive reopening, idempotent retry, conflicting writer', t => {
  const l = lab(t)
  l.enroll()
  l.at(800)
  const command = observe(events(l.original)[0])
  const receipt = l.stores[0].run(command)
  const other = l.reopen()
  try {
    assert.throws(() => other.run(observe(events(l.fork)[0])), /EQUIVOCATION/)
    l.at(850)
    assert.deepEqual(other.run(command),receipt)
    l.at(820)
    assert.throws(() => l.stores[0].run(command),/CLOCK_ROLLBACK/)
  } finally { other.close() }
  l.stores[0].close()
  l.stores[0] = l.reopen()
  l.at(3000)
  assert.deepEqual(l.stores[0].run(command),receipt)
  assert.throws(() => l.stores[0].run({op:'enroll',config:l.config}),/ENROLLMENT/)
})

test('no enrollment retroactively or without the pinned roster', t => {
  const l = lab(t)
  const dup = structuredClone(l.config)
  dup.observers[1] = dup.observers[0]
  assert.throws(() => policy(dup),/ROSTER/)
  dup.observers[1] = dup.plan.agent
  dup.observers.sort()
  assert.throws(() => policy(dup),/ROSTER/)
  assert.throws(() => l.all({op:'export'}),/NOT_ENROLLED/)
  l.at(100)
  assert.throws(l.enroll,/ENROLLMENT/)
})

test('worker clock controls open and close, including both exact boundaries', t => {
  const l = lab(t)
  l.enroll()
  const e = events(l.original)[0]
  assert.throws(() => l.all(observe(e)),/WINDOW/)
  l.at(100)
  assert.equal(l.stores[0].run({...observe(e),time:1}).time,100)
  l.at(1100)
  assert.throws(() => l.stores[1].run(observe(e)),/EQUIVOCATION/)
  assert.equal(l.stores[1].run({op:'export'}).receipts[1].value,'absent')
  assert.throws(() => l.all(seal(l.original)),/EARLY_SEAL/)
})

test('no forged or cross-plan agent submission can reserve a slot', t => {
  const l = lab(t)
  l.enroll()
  l.at(900)
  const e = events(l.original)[0]
  assert.throws(() => l.all(observe({...e,id:zero})),/REGISTRATION/)
  assert.throws(() => l.all(observe({...e,seq:7})),/SEQUENCE/)
  assert.throws(() => l.all(observe({...e,commitment:zero})),/BAD_SIGNATURE_agent/)
  l.all(observe(e))
})

test('no transcript release leaves a visible unsigned outcome gap', t => {
  const l = lab(t)
  l.ingest()
  const logs = l.all({op:'export'})
  assert.equal(inventory(l.config,logs).status,'NO_SEAL_QUORUM')
  assert.throws(() => audit(l.config,logs,...bytes(l.original)),/UNSEALED/)
  assert.throws(() => l.all(seal(l.fork)),/OBSERVATION_MISMATCH/)
  l.all(seal(l.original))
  assert.equal(inventory(l.config,l.all({op:'export'})).status,'AWAITING_OPENINGS')
})

test('signed timeout produces no performance report, explicit pass counts', t => {
  const l = lab(t,'timeout')
  const result = audit(l.config,l.finish(),...bytes(l.original))
  assert.equal(result.status,'WITHHELD')
  assert.deepEqual(result.missed,[0])
  assert.equal('report' in result,false)
  const other = lab(t,'pass')
  const pass = audit(other.config,other.finish(),...bytes(other.original))
  assert.equal(pass.report.passes,1)
  assert.equal(pass.report.net.agent,'0')
})

test('an absent management decision also suppresses the score', t => {
  const l = lab(t)
  l.enroll()
  const d = scenario()
  d.plan = l.config.plan
  d.rows = [{ action:'long',seen:800 },{ action:'timeout',seen:3100 }]
  d.tape = [d.tape[0]]
  const missed = issue(d)
  l.at(800)
  l.all(observe(events(missed)[0]))
  l.at(5200)
  l.all(seal(missed))
  const result = audit(l.config,l.all({op:'export'}),...bytes(missed))
  assert.deepEqual(result.missed,[1])
  assert.equal(result.status,'WITHHELD')
})

test('equivocation on prices is blocked after sealing, including after restart', t => {
  const l = lab(t)
  const logs = l.finish()
  const d = scenario()
  d.plan = l.config.plan
  d.rows = [{action:'long',seen:800},{action:'hold',seen:2600}]
  d.tape = [d.tape[0]]
  const alternate = issue(d)
  assert.deepEqual(events(l.original),events(alternate))
  const reopened = l.reopen()
  try {
    assert.throws(() => reopened.run(seal(alternate)), /EQUIVOCATION/)
  } finally { reopened.close() }
  assert.throws(() => audit(l.config,logs,...bytes(alternate)), /SEAL_MISMATCH/)
})

test('signature, order, roster and truncation checks', t => {
  const l = lab(t)
  const original = l.finish()
  const check = (edit, pattern) => {
    const logs = structuredClone(original)
    edit(logs[0])
    assert.throws(() => audit(l.config,logs,...bytes(l.original)),pattern)
  }
  check(x => x.pub = zero,/UNTRUSTED/)
  check(x => x.receipts[1].time--,/BAD_SIGNATURE/)
  check(x => x.receipts[1].value = 'absent',/BAD_SIGNATURE/)
  check(x => x.receipts.splice(1,1),/JOURNAL_SEQUENCE/)
  check(x => x.receipts.pop(),/UNSEALED/)
  const replacement = structuredClone(l.config)
  replacement.observers[0] = zero
  assert.throws(() => audit(replacement,original,...bytes(l.original)),/UNTRUSTED|BAD_SIGNATURE/)
})

test('three direct receipts reveal substitution without a final observer seal', t => {
  const l = lab(t)
  l.enroll()
  l.at(750)
  const event = events(l.original)[0]
  const votes = l.all(observe(event)).map((r,i) => ({
    ...r, pub:l.stores[i].run({op:'export'}).pub
  }))
  const certificate = { event, votes:votes.slice(0,3) }
  assert.equal(verifyDelivery(l.config,certificate).seq,0)
  assert.equal(challenge(l.config,certificate,...bytes(l.original)).status,'MATCH')
  assert.equal(challenge(l.config,certificate,...bytes(l.fork)).status,'CONTRADICTION')
  assert.throws(() => verifyDelivery(l.config,{event,votes:votes.slice(1,3)}),/QUORUM/)
  assert.throws(() => verifyDelivery(l.config,{event,votes:[votes[0],votes[1],votes[1]]}),/VOTER/)
  assert.throws(() => verifyDelivery(l.config,{event:events(l.fork)[0],votes}),/DELIVERY_VALUE/)
  votes[0].time++
  assert.throws(() => verifyDelivery(l.config,certificate),/BAD_SIGNATURE/)
})

test('a publisher cannot replace an acknowledged losing long with a signed pass', t => {
  const l = lab(t)
  const logs = l.finish()
  const d = scenario()
  d.plan = l.config.plan
  d.rows = [{ action:'pass',seen:800 },{ action:'flat',seen:3100 }]
  d.tape = [d.tape[2]]
  const rewritten = issue(d)
  assert.equal(inspectEpoch(...bytes(rewritten)).report.net.agent,'0')
  assert.throws(() => audit(l.config,logs,...bytes(rewritten)), /OBSERVATION_MISMATCH/)
})
