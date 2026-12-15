import test from 'node:test'
import assert from 'node:assert/strict'
import { analyze, quantile, report } from '../research/analysis.mjs'
import { workload, sizes } from '../research/benchmark.mjs'
import { plots } from '../research/plots.mjs'

const data = analyze()
function choose(n,k) {
  if(k<0 || k>n) return 0
  let c=1
  for(let i=1;i<=k;i++) c=c*(n-i+1)/i
  return c
}

test('masks partition the nonempty powerset and preserve paired effects',()=>{
  const {masks,sensitivity}=data
  assert.equal(masks.length,2**report.opportunities-1)
  assert.equal(masks.at(-1).agentMicroUSD,report.net.agent)
  assert.equal(masks.at(-1).exitEffectMicroUSD,report.net.management)
  assert.equal(masks.filter(m=>m.agentMicroUSD==='0').length,7)
  assert.equal(masks.filter(m=>BigInt(m.agentMicroUSD)>0n).length,1192)
  for(const s of sensitivity) {
    const group=masks.filter(m=>m.retained===report.opportunities-s.removed)
    assert.equal(s.sets,choose(report.opportunities,s.removed))
    const net=group.map(m=>Number(m.agentMicroUSD))
    // Clear the denominator and verify the exact finite-population mean.
    assert.equal(net.reduce((a,b)=>a+b,0)*report.opportunities,
      s.sets*(report.opportunities-s.removed)*Number(report.net.agent))
    assert.equal(String(Math.min(...net)),s.minMicroUSD)
    assert.equal(String(Math.max(...net)),s.maxMicroUSD)
  }
})

test('closed form for disjoint and singleton intersections verifies all quorum cells',()=>{
  assert.equal(data.cells.length,35)
  for (const {n,q,branches,conflicts,available} of data.cells) {
    const expected=choose(n,q)*((n+1)*choose(n-q,q)+q*choose(n-q,q-1))
    assert.equal(conflicts,expected)
    assert.equal(branches,(n+1)*choose(n,q)**2)
    assert.equal(conflicts===0 && Boolean(available), 2*q-n>1 && q<=n-1)
  }
})

test('benchmark inputs authenticate in both modes and include exactly two actions per slot',()=>{
  const {base,witnessed,baseBytes,witnessedBytes}=workload(4)
  const a=base(), b=witnessed()
  assert.equal(b.status,'WITNESSED_PAPER')
  assert.deepEqual(b.report,a)
  assert.equal(a.trades,4)
  assert.equal(a.missedReview,0)
  assert.equal(baseBytes,data.timings[0].bytes)
  assert.equal(witnessedBytes,data.timings[1].bytes)
})

test('raw observations support the timing summaries',()=>{
  assert.deepEqual(data.raw.points.map(p=>p.count),sizes)
  assert.equal(quantile([9,3,7,5,4],0.5),5)
  for(const p of data.raw.points) {
    assert.equal(p.samples.length,data.raw.repetitions)
    for(const s of p.samples) for(const m of Object.values(s)) {
      assert.ok(m.wallNs>0 && m.cpuUs>0)
    }
  }
  for(const r of data.timings) assert.ok(0<r.p10Ns && r.p10Ns<=r.medianNs && r.medianNs<=r.p90Ns)
})

test('all plots have accessible titles and no active or remote elements',()=>{
  for(const draw of Object.values(plots)) {
    const svg=draw(data)
    assert.match(svg,/<title id="title">.+<\/title>/)
    assert.match(svg,/<desc id="desc">.+<\/desc>/)
    assert.doesNotMatch(svg,/<script|href=|<image|foreignObject|NaN|Infinity|undefined/i)
  }
})
