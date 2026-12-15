// Check the public walkthrough without evaluating shell commands from Markdown.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const readme = readFileSync(join(root, 'README.md'), 'utf8')
const sample = readme.match(/```json\n([\s\S]*?)\n```/)
assert.ok(sample, 'Missing witness demo JSON in README.md')
const expected = JSON.parse(sample[1])

function run(script, args, exit = 0) {
  const result = spawnSync(process.execPath, [script, ...args], {
    cwd: root, encoding: 'utf8', timeout: 45_000
  })
  if (result.error) throw result.error
  assert.equal(result.status, exit, [script, result.stdout, result.stderr].join('\n'))
  return exit === 1 ? result.stderr.trim() : JSON.parse(result.stdout)
}

const temp = mkdtempSync(join(tmpdir(), 'seer-docs-'))
try {
  const dir = join(temp, 'evidence')
  const demo = run('research/witness-demo.mjs', [dir])
  assert.deepEqual(demo, expected, 'Witness demo differs from README.md')
  console.log('README witness summary matches')

  const file = name => join(dir, name + '.json')
  const config = file('config')
  const certificate = file('certificate')
  const original = [file('epoch'), file('pins')]
  const reissued = [file('alternate'), file('alternatePins')]

  const first = run('src/cli.mjs', original)
  const second = run('src/cli.mjs', reissued)
  assert.equal(first.registration, second.registration)
  assert.notEqual(first.checkpoint, second.checkpoint)
  assert.equal(first.net.agent, demo.originalMicroUSD)
  assert.equal(second.net.agent, demo.operatorOnlyWithSubstitutedPinsMicroUSD)

  const check = run('witness/challenge.mjs', [config, certificate, ...original])
  const dispute = run('witness/challenge.mjs', [config, certificate, ...reissued], 4)
  assert.equal(check.status, 'MATCH')
  assert.equal(check.seq, demo.disputedIndex)
  assert.equal(check.value, check.claimed)
  assert.equal(dispute.status, 'CONTRADICTION')
  assert.equal(dispute.seq, check.seq)
  assert.equal(dispute.value, check.value)
  assert.notEqual(dispute.value, dispute.claimed)

  const audit = run('witness/cli.mjs', [config, file('logs'), ...original])
  assert.equal(audit.status, 'WITNESSED_PAPER')
  assert.deepEqual(audit.report, first)
  const unsealed = run('witness/cli.mjs', [config, file('unsealed')], 3)
  assert.equal(unsealed.status, 'NO_SEAL_QUORUM')
  assert.ok(!('report' in unsealed))
  const rejection = run('witness/cli.mjs', [config, file('logs'), ...reissued], 1)
  assert.equal(rejection, 'Rejected OBSERVATION_MISMATCH')
  console.log('Seven walkthrough checks passed, including expected exits 4, 3 and 1')
} finally {
  rmSync(temp, {recursive: true, force: true})
}
