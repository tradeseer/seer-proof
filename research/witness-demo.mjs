// Four real processes, independent random keys and local clocks. All four
// are on one host. The fixture sender knows the synthetic outcomes up front.
import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { once } from 'node:events'
import { setTimeout as sleep } from 'node:timers/promises'
import assert from 'node:assert/strict'
import { issue, pack, scenario } from './fixture.mjs'
import { inspectEpoch } from '../src/verify.mjs'
import { audit, inventory, verifyDelivery, challenge } from '../witness/policy.mjs'
import { heading, muted, receipt, comparison } from './terminal.mjs'

const live = process.argv[2] === '--live'
const outputDir = process.argv[live ? 3 : 2]

async function start(dir, children) {
  const script = fileURLToPath(new URL('../witness/worker.mjs', import.meta.url))
  const child = spawn(process.execPath, [script, dir, '--init'], {stdio:['pipe','pipe','inherit']})
  children.push(child)
  const lines = createInterface({input:child.stdout})[Symbol.asyncIterator]()
  async function next() {
    const line = await lines.next()
    if (line.done) throw Error('WORKER_CLOSED')
    return JSON.parse(line.value)
  }
  const {pub} = await next()
  return { pub, async send(command) {
    child.stdin.write(pack(command))
    return await next()
  }}
}

const temp = mkdtempSync(join(tmpdir(), 'seer-quorum-'))
const children = []
try {
  const peers = await Promise.all([0,1,2,3].map(i => start(join(temp, String(i)), children)))
  const send = async command => {
    const replies = await Promise.all(peers.map(peer => peer.send(command)))
    return replies.map(r => {
      if (r.error) throw Error(r.error)
      return r.result
    })
  }
  const d = scenario()
  d.rows = [...d.rows.slice(0,2), ...d.rows.slice(4,6)]
  d.tape = [d.tape[0], d.tape[2]]
  const {plan} = d
  plan.count = 2
  plan.step = 650
  plan.start = Date.now() + 1200
  const at = n => plan.start + n * plan.step
  const wait = async n => {
    while (Date.now() < at(n)) await sleep(at(n) - Date.now())
  }
  const config = {plan, observers: peers.map(p => p.pub).sort(), profile:'witness-3-of-4-v1'}
  await send({op:'enroll', config})
  const offsets = [0,2,6,8]
  d.rows.forEach((r,i) => { r.seen = at(offsets[i]) + 100 })
  const original = issue(d)
  const open = ({bundle,pins}) => inspectEpoch(pack(bundle),pack(pins))
  const {events} = open(original)
  const alt = structuredClone(d)
  alt.rows[2] = {action:'timeout', seen:at(7)}
  alt.rows[3] = {action:'flat', seen:at(9)}
  const hidden = issue(alt)
  const alternate = open(hidden)

  if (live) {
    console.log(heading('  SEER PROOF') + muted('  /  synthetic replay'))
    console.log('  ' + peers.length + ' local observers enrolled')
    console.log()
    console.log(heading('  ID  DECISION  DIGEST        CERT'))
  }
  const certificates = []
  for (const [seq, event] of events.entries()) {
    await wait(offsets[seq] + 0.1)
    const replies = await send({op:'observe', event})
    const votes = replies.map((vote,i) => ({pub:peers[i].pub, ...vote}))
    const certificate = {event, votes:votes.slice(0,3)}
    const proof = verifyDelivery(config, certificate)
    if (live) receipt(proof, d.rows[seq].action)
    certificates.push(certificate)
  }
  const certificate = certificates[2]
  await wait(11)
  const disputed = challenge(config,certificate,pack(hidden.bundle),pack(hidden.pins))
  assert.equal(disputed.status,'CONTRADICTION')
  const evidence = await send({op:'export'})
  const withheld = inventory(config, evidence)
  assert.equal(withheld.status, 'NO_SEAL_QUORUM')
  const refused = await Promise.all(peers.map(peer => peer.send({op:'seal', ...hidden})))
  assert.ok(refused.every(r => r.error === 'OBSERVATION_MISMATCH'))
  await send({op:'seal', ...original})
  const logs = await send({op:'export'})
  const evaluate = (view, count) => audit(config, logs.slice(0,count), pack(view.bundle), pack(view.pins))
  const result = evaluate(original, 3)
  assert.equal(result.status, 'WITNESSED_PAPER')
  assert.throws(() => evaluate(hidden, 4), /OBSERVATION_MISMATCH/)
  assert.throws(() => evaluate(original, 2), /QUORUM/)
  if (outputDir) {
    const out = outputDir
    mkdirSync(out, {mode:0o700})
    for (const [name, obj] of Object.entries({
      config, logs, certificate, unsealed:evidence, epoch:original.bundle, pins:original.pins,
      alternate:hidden.bundle, alternatePins:hidden.pins
    })) writeFileSync(join(out,name+'.json'),pack(obj), {flag:'wx'})
  }
  if (live) {
    const match = challenge(config, certificate, pack(original.bundle), pack(original.pins))
    assert.equal(match.status, 'MATCH')
    comparison({
      original: result.report.net.agent, reissued: alternate.report.net.agent,
      before: d.rows[disputed.seq].action, after: alt.rows[disputed.seq].action,
      match, dispute: disputed, refused: refused.length
    })
  } else console.log(JSON.stringify({
    workers: peers.length, uniqueKeys: new Set(config.observers).size,
    decisions: events.length, originalMicroUSD: result.report.net.agent,
    operatorOnlyWithSubstitutedPinsMicroUSD: alternate.report.net.agent,
    deliveryChallenge: disputed.status, disputedIndex: disputed.seq,
    unsealed: withheld.status, refusedFork: refused.length, threeOfFour: result.status,
    twoOfFour: 'REJECTED', scope:'synthetic, single host'
  }, null, 2))
} finally {
  await Promise.all(children.map(async child => {
    if (child.exitCode !== null || child.signalCode !== null) return
    const closed = once(child, 'close')
    child.stdin.end()
    await closed
  }))
  rmSync(temp, {recursive:true, force:true})
}
