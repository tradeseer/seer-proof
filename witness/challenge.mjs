import { readFileSync } from 'node:fs'
import { parse } from '../src/encoding.mjs'
import { challenge } from './policy.mjs'

const args = process.argv.slice(2)
if (args.length !== 4) {
  console.error('Usage: node witness/challenge.mjs <trusted-plan> <certificate> <epoch> <pins>')
  process.exitCode = 2
} else {
  try {
    const [trusted, certificate, bundle, pins] = args.map(f => readFileSync(f))
    const result = challenge(parse(trusted), parse(certificate), bundle, pins)
    console.log(JSON.stringify(result, null, 2))
    if (result.status === 'CONTRADICTION') process.exitCode = 4
  } catch (e) {
    console.error('Rejected', /^[A-Z_]{1,48}$/.test(e.message) ? e.message : 'INVALID_INPUT')
    process.exitCode = 1
  }
}
