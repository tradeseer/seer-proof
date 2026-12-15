import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { verifyEpoch } from '../src/verify.mjs'
import { canonical, frame, hash, parse } from '../src/encoding.mjs'
import { scenario, pack, issue } from '../research/fixture.mjs'

const read = f => readFileSync(new URL('../examples/' + f, import.meta.url))
const input = read('epoch.json')
const trust = read('pins.json')
const good = JSON.parse(read('report.json'))
const verify = ({ bundle, pins }) => verifyEpoch(pack(bundle), pack(pins))
const zero = '00'.repeat(32)

test('public test vector, full deterministic replay', () => {
  assert.deepEqual(verifyEpoch(input, trust), good)
  assert.deepEqual(verify(issue()), good)
  assert.equal(good.trades + good.passes + good.missedEntry, 12)
  assert.equal(good.missedReview, 1)
  assert.equal(good.net.agent, '-6093500')
  assert.equal(good.net.management, '5990000')
  assert.equal(good.slotBoundaryDrawdown, '13498500')
})

test('canonical ASCII subset, framing and role separation', () => {
  assert.equal(canonical({ z: 'foo', a: [5, 1] }), '{"a":[5,1],"z":"foo"}')
  assert.equal(frame('x', 1).toString(), 'seer-proof/v1\0x\x001')
  assert.notEqual(hash('agent', {}), hash('market', {}))
})

for (const wire of ['{"a":1,"a":2}', '{"b":1,"a":2}', '2.0', '1e0', '-0',
  '9007199254740992', 'false', 'null', '"λ"', '[] ', '[[[[[[[[[[[[[1]]]]]]]]]]]]]']) {
  test('reject encoding ' + wire, () => assert.throws(() => parse(Buffer.from(wire + '\n'))))
}
test('byte and document bounds', () => {
  assert.throws(() => parse(Buffer.from([34, 255, 34, 10])), /ASCII/)
  assert.throws(() => parse(Buffer.alloc(4194305)), /SIZE/)
  assert.throws(() => parse(Buffer.from('{}')), /NONCANONICAL/)
})

for (const [label, change, error] of [
  ['re-register with cheaper fees', b => b.plan.feeBps = 0, 'REGISTRATION'],
  ['extra report override', b => b.profit = 9999, 'SCHEMA'],
  ['delete losing pair', b => b.rows.splice(4, 2), 'ROW_COUNT'],
  ['omit flat observation', b => b.rows.splice(7, 1), 'ROW_COUNT'],
  ['remove last pair', b => b.rows.splice(-2), 'ROW_COUNT'],
  ['duplicate pair', b => b.rows.splice(4, 2, ...b.rows.slice(0, 2)), 'RANGE'],
  ['retimed duplicate', b => b.rows[4] = { ...b.rows[0], seen: b.rows[4].seen }, 'BAD_SIGNATURE_agent'],
  ['reorder decisions', b => b.rows.reverse(), 'ACTION'],
  ['replace losing long', b => b.rows[4].action = 'short', 'BAD_SIGNATURE_agent'],
  ['substitute research digest', b => b.rows[4].context = zero, 'BAD_SIGNATURE_agent'],
  ['substitute salt', b => b.rows[4].salt = zero, 'BAD_SIGNATURE_agent'],
  ['edit witness time', b => b.rows[4].seen -= 1, 'BAD_SIGNATURE_receipt'],
  ['substitute witness', b => b.rows[4].witnessSig = zero.repeat(2), 'BAD_SIGNATURE_receipt'],
  ['suppress valid quote', b => b.tape.pop(), 'TAPE_COUNT'],
  ['rewrite fee-like cash flow', b => b.tape[0].fundA++, 'BAD_SIGNATURE_market'],
  ['alter quote', b => b.tape[0].mid.bid--, 'BAD_SIGNATURE_market'],
  ['corrupt final seal', b => b.sealSig = zero.repeat(2), 'BAD_SIGNATURE_seal'],
  ['disallowed signature format', b => b.rows[0].agentSig = 'F'.repeat(128), 'HEX']
]) {
  test(label, () => {
    const b = JSON.parse(input)
    change(b)
    assert.throws(() => verifyEpoch(pack(b), trust), new RegExp(error))
  })
}

// These inputs are signed again so the corresponding semantic checks must run.
for (const [label, change, error] of [
  ['same signer in two roles', d => d.plan.market = d.plan.witness, 'ROLE_REUSE'],
  ['unknown version', d => d.plan.version = 'live', 'VERSION'],
  ['field extension', d => d.plan.leverage = 10, 'SCHEMA'],
  ['too many slots', d => d.plan.count = 1025, 'RANGE'],
  ['negative fee', d => d.plan.feeBps = -1, 'RANGE'],
  ['crossed book', d => d.tape[0].mid.ask = 1, 'RANGE'],
  ['insufficient depth on unused leg', d => d.tape[0].end.askSize = 0, 'RANGE'],
  ['insufficient depth on a pass', d => d.tape[3].mid.bidSize = 0, 'RANGE'],
  ['missing quote', d => delete d.tape[2].mid, 'SCHEMA'],
  ['decision exactly at cutoff', d => d.rows[0].seen = 1000, 'RANGE'],
  ['early management', d => d.rows[1].seen = 1999, 'RANGE'],
  ['premature timeout', d => d.rows[8].seen--, 'TIMEOUT_CLOCK'],
  ['hidden review', d => d.rows[1].action = 'flat', 'ACTION'],
  ['phantom exit after pass', d => d.rows[7].action = 'exit', 'ACTION'],
  ['absent slot despite signed ending', d => d.rows.splice(-2), 'ROW_COUNT']
]) {
  test('signed invalid case, ' + label, () => {
    const data = scenario()
    change(data)
    assert.throws(() => verify(issue(data)), new RegExp(error))
  })
}

test('split view passes with substituted trust and fails against external seal', () => {
  const alternate = scenario()
  alternate.rows[4].action = 'short'
  const fork = issue(alternate)
  assert.equal(fork.pins.registration, good.registration)
  assert.equal(verify(fork).net.agent, '7920500')
  assert.throws(() => verifyEpoch(pack(fork.bundle), trust), /CHECKPOINT/)
})

test('changing registration requires both new pins and a newly issued log', () => {
  const d = scenario()
  d.plan.experiment = 'ANOTHER'
  const replay = issue(d)
  replay.bundle.rows = JSON.parse(input).rows
  assert.throws(() => verify(replay), /BAD_SIGNATURE_agent/)
})

test('no report on CLI failure', () => {
  const root = fileURLToPath(new URL('../', import.meta.url))
  const cli = (...args) => spawnSync(process.execPath, ['src/cli.mjs', ...args], {cwd: root})
  const bad = cli('examples/epoch.json', 'examples/epoch.json')
  assert.equal(bad.status, 1)
  assert.equal(bad.stdout.length, 0)
  assert.equal(cli().status, 2)
  assert.deepEqual(JSON.parse(cli('examples/epoch.json', 'examples/pins.json').stdout), good)
})
