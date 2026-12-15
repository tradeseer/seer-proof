import { readFileSync } from 'node:fs'
import { parse } from '../src/encoding.mjs'
import { audit, inventory } from './policy.mjs'

const args = process.argv.slice(2)
if (![2, 4].includes(args.length)) {
  console.error('Usage: node witness/cli.mjs <trusted-plan.json> <journals.json> [epoch.json pins.json]')
  process.exitCode = 2
} else {
  try {
    const [trusted, journals, epoch, pins] = args.map(f => readFileSync(f))
    const result = epoch ? audit(parse(trusted), parse(journals), epoch, pins) :
      inventory(parse(trusted), parse(journals))
    console.log(JSON.stringify(result, null, 2))
    if (result.status !== 'WITNESSED_PAPER') process.exitCode = 3
  } catch (e) {
    console.error('Rejected', /^[A-Z_]{1,48}$/.test(e.message) ? e.message : 'INVALID_INPUT')
    process.exitCode = 1
  }
}
