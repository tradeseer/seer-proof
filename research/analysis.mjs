import { readFileSync } from 'node:fs'
import { verifyEpoch } from '../src/verify.mjs'
import { enumerate } from './quorum.mjs'
import { ranges } from './ranges.mjs'
import { frontier } from './sensitivity.mjs'

const read = file => readFileSync(new URL('../' + file, import.meta.url))
export const report = verifyEpoch(read('examples/epoch.json'),read('examples/pins.json'))

// Each mask indexes scheduled opportunities, including flat decisions.
// Bit i is one iff the i-th slot is retained. The empty set is excluded.
export function subsets(slots) {
  if (slots.length > 16) throw Error('ENUMERATION_LIMIT')
  const rows = []
  for (let mask=1; mask<2**slots.length; mask++) {
    let net = 0n, management = 0n, retained = 0
    for (const [i,slot] of slots.entries()) {
      if (!(mask & (1 << i))) continue
      net += BigInt(slot.agent)
      management += BigInt(slot.management)
      retained++
    }
    rows.push({mask, retained, agentMicroUSD:String(net), exitEffectMicroUSD:String(management)})
  }
  return rows
}

export function quorumGrid() {
  const cells = []
  for (let n=2; n<=8; n++) for (let q=1; q<=n; q++) {
    const row = enumerate(n,q,1)
    cells.push({n,q,branches:row.branches,conflicts:row.conflicts,
      minHonest:row.minHonest, available:Number(row.availableWithSilentFaults)})
  }
  return cells
}

// Nearest-rank empirical quantile, no interpolation.
export function quantile(xs,p) {
  return [...xs].sort((a,b) => a-b)[Math.ceil(p*xs.length)-1]
}

export function timing(raw) {
  return raw.points.flatMap(point => ['base','witnessed'].map(mode => {
    const wall = point.samples.map(s => s[mode].wallNs)
    const cpu = point.samples.map(s => s[mode].cpuUs)
    return {slots:point.count, mode, bytes:point[mode+'Bytes'],
      signatures:mode==='base' ? 4*point.count+2 : 10*point.count+8,
      p10Ns:quantile(wall,0.1), medianNs:quantile(wall,0.5), p90Ns:quantile(wall,0.9),
      medianCpuUs:quantile(cpu,0.5)}
  }))
}

export function analyze() {
  const raw = JSON.parse(read('research/data/benchmark.json'))
  const bounds = Object.entries(ranges()).map(([term,x])=>({term,...x}))
  const cells = quorumGrid()
  const masks = subsets(report.slots)
  const sensitivity = frontier(report.slots,'agent').map(({removed,min,max})=>{
    const candidates = masks.filter(r=>r.retained === report.opportunities-removed)
    return {removed,minMicroUSD:min,maxMicroUSD:max,sets:candidates.length,
      positive:candidates.filter(r=>BigInt(r.agentMicroUSD)>0n).length}
  })
  let agent = 0n, hold = 0n
  const path = report.slots.map(s=>{
    agent += BigInt(s.agent)
    hold += BigInt(s.hold)
    return {slot:s.i+1, entry:s.entry, review:s.review,
      cumulativeAgentMicroUSD:String(agent), cumulativeHoldMicroUSD:String(hold),
      exitEffectMicroUSD:s.management}
  })
  return {masks, sensitivity, path, cells, bounds, timings:timing(raw), raw}
}
