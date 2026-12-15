// Verification only. Issue synthetic, already-signed journals before starting
// the clock. Never read credentials, create databases or contact a service.
import { cpus } from 'node:os'
import { generateKeyPairSync, sign } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { frame, parse } from '../src/encoding.mjs'
import { inspectEpoch, verifyEpoch } from '../src/verify.mjs'
import { audit, eventHash, policy } from '../witness/policy.mjs'
import { issue, pack, scenario } from './fixture.mjs'

export const sizes = [4,8,16,32,64,128,256,512,1024]
export function workload(count) {
  const {plan,tape} = scenario()
  plan.start = 10000
  plan.count = count
  const rows = Array.from({length:count}, (_,i) => [
    {action: i % 2 ? 'short' : 'long', seen:plan.start + (6*i+0.5)*plan.step},
    {action: i % 3 ? 'hold' : 'exit', seen:plan.start + (6*i+2.5)*plan.step}
  ]).flat()
  const issued = issue({plan, rows, tape:Array.from({length:count}, (_,i) => tape[i%tape.length])})
  const bytes = pack(issued.bundle), pins = pack(issued.pins)
  const { report, events } = inspectEpoch(bytes,pins)
  const keys = Array.from({length:4}, () => {
    const {publicKey, privateKey} = generateKeyPairSync('ed25519')
    const pub = publicKey.export({format:'der',type:'spki'}).subarray(-32).toString('hex')
    return {pub,privateKey}
  })
  const config = {plan, observers:keys.map(k => k.pub).sort(), profile:'witness-3-of-4-v1'}
  const {scope, end} = policy(config)
  const values = [report.registration,...events.map(eventHash),report.checkpoint]
  const times = [plan.start-1,...rows.map(r=>r.seen),end]
  const logs = keys.slice(0,3).map(({pub,privateKey}) => ({
    pub, receipts:values.map((value,i) => {
      const row = { seq:i-1, value, time:times[i] }
      const sig = sign(null,frame('observer/vote',{scope,pub,...row}),privateKey).toString('hex')
      return {...row,sig}
    })
  }))
  const roster = pack(config), transcripts = pack(logs)
  const base = () => verifyEpoch(bytes,pins)
  const witnessed = () => audit(parse(roster),parse(transcripts),bytes,pins)
  const expected = witnessed()
  assert.equal(expected.status,'WITNESSED_PAPER')
  assert.deepEqual(expected.report,base())
  const baseBytes = bytes.length + pins.length
  return { base, witnessed, baseBytes, witnessedBytes:baseBytes+roster.length+transcripts.length }
}

export function benchmark() {
  const raw = {node:process.version, openssl:process.versions.openssl,
    platform:process.platform, arch:process.arch, cpu:cpus()[0].model,
    warmups:2, repetitions:11, points:[]}
  for (const count of sizes) {
    const {base,witnessed,baseBytes,witnessedBytes} = workload(count)
    const point = { count, baseBytes, witnessedBytes, samples:[] }
    // Alternate AB and BA to limit systematic first-run bias.
    for (let i=0; i<raw.repetitions+raw.warmups; i++) {
      const sample = {}
      const order = Object.entries({base,witnessed})
      for (const [key, fn] of (i%2 ? order.reverse() : order)) {
        const cpu = process.cpuUsage()
        const t = process.hrtime.bigint()
        const value = fn()
        const wallNs = Number(process.hrtime.bigint()-t)
        const {user,system} = process.cpuUsage(cpu)
        assert.equal((value.report ?? value).opportunities,count)
        sample[key] = {wallNs, cpuUs:user+system}
      }
      if (i>=raw.warmups) point.samples.push(sample)
    }
    raw.points.push(point)
    console.error('measured',count,'slots')
  }
  return raw
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  console.log(JSON.stringify(benchmark(),null,2))
}
