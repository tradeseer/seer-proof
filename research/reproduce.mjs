import { chart, sensitivity } from './sensitivity.mjs'
import { readFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { verifyEpoch } from '../src/verify.mjs'
import { issue, pack } from './fixture.mjs'
import { experiment } from './omissions.mjs'

const { bundle, pins } = issue()
const report = verifyEpoch(pack(bundle), pack(pins))
const pretty = obj => Buffer.from(JSON.stringify(obj, null, 2) + '\n')
for (const [file, contents] of [
  ['sensitivity.svg', Buffer.from(chart())], ['sensitivity.json', pretty(sensitivity())],
  ['epoch.json', pack(bundle)], ['pins.json', pack(pins)],
  ['report.json', pretty(report)], ['omissions.json', pretty(experiment())]
]) {
  const saved = readFileSync(new URL('../examples/' + file, import.meta.url))
  assert.ok(contents.equals(saved), file + ' diverged')
  console.log('identical', file)
}
