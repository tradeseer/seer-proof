import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { usd } from '../research/terminal.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const run = (name, args, status = 0) => {
  const result = spawnSync(process.execPath, ['research/' + name + '.mjs', ...args], {
    cwd: root, encoding: 'utf8', timeout: 45_000
  })
  if (result.error) throw result.error
  assert.equal(result.status, status, result.stderr)
  assert.ok(!result.stdout.includes('\x1b'), 'Piped output must be plain text')
  return result.stdout
}

test('live display checks both histories against the retained certificate', () => {
  const log = run('witness-demo', ['--live'])
  const receipts = [...log.matchAll(/(\d\d)  (\w+)\s+([0-9a-f]{10})\s+3 sigs/g)]
  assert.deepEqual(receipts.map(r => [r[1], r[2]]), [
    ['00', 'LONG'], ['01', 'EXIT'], ['02', 'LONG'], ['03', 'HOLD']
  ])
  assert.match(log, /Original\s+-4\.2500\s+MATCH/)
  assert.match(log, /Reissued\s+\+2\.8735\s+CONTRADICTION/)
  assert.match(log, /#02\s+LONG -> TIMEOUT\s+4 refused/)
})

test('the selected sum can turn positive or stay unchanged and still fail verification', () => {
  for (const [label, amount] of [['3', '+1.0300'], ['4', '-6.0935']]) {
    const log = run('omissions', ['--omit', label])
    assert.equal(log.match(/Without slot \d+\s+([+-][.\d]+) USD/)[1], amount)
    assert.match(log, /REJECTED\s+11\/12 slots\s+ROW_COUNT/)
  }
  for (const invalid of ['0', '13', '1.5', 'none']) {
    assert.equal(run('omissions', ['--omit', invalid], 2), '')
  }
})

test('subset display agrees with the published machine-readable result', () => {
  const saved = readFileSync(new URL('../examples/omissions.json', import.meta.url), 'utf8')
  assert.equal(run('omissions', []), saved)
  const data = JSON.parse(saved)
  const summary = run('omissions', ['--summary'])
  const counts = [...summary.matchAll(/[\d,]+$/gm)].map(([n]) => Number(n.replaceAll(',', '')))
  assert.deepEqual(counts, [data.nonemptySubsets, data.profitableSubsets,
    data.accepted, data.acceptedTrimmed])
})

test('display retains microdollars and never rounds a small outcome to zero', () => {
  assert.equal(usd('0'), '0.0000')
  assert.ok(usd('-1').includes('-0.000001'))
  assert.ok(usd('9007199254740993').includes('+9007199254.740993'))
})
