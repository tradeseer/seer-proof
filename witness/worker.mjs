import { createInterface } from 'node:readline'
import { canonical, parse } from '../src/encoding.mjs'
import { initialize, openObserver } from './store.mjs'

// Local administrative interface. One NDJSON object per line. No peer
// accepts a filesystem path, timestamp, private key or SQL over this channel.
const dir = process.argv[2]
if (!dir || (process.argv.length !== 3 && process.argv[3] !== '--init')) {
  throw new Error('Usage: node witness/worker.mjs <directory> [--init]')
}
const pub = process.argv[3] === '--init' ? initialize(dir) : undefined
const observer = openObserver(dir)
const output = obj => console.log(canonical(obj))
output(pub ? { pub } : { status: 'restarted' })
let ticking = false
const timer = setInterval(() => {
  if (!ticking) return
  observer.run({op:'tick'})
}, 200)
try {
  for await (const line of createInterface({input:process.stdin, crlfDelay:Infinity})) {
    try {
      const command = parse(Buffer.from(line + '\n'))
      if (command.op === 'seal') {
        command.bundle = Buffer.from(canonical(command.bundle) + '\n')
        command.pins = Buffer.from(canonical(command.pins) + '\n')
      }
      const result = observer.run(command)
      ticking = true
      output({result})
    } catch (e) {
      output({error: /^[A-Z_]{1,48}$/.test(e.message) ? e.message : 'INVALID_REQUEST'})
    }
  }
} finally {
  clearInterval(timer)
  observer.close()
}
