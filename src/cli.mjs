import { openSync, fstatSync, readFileSync, closeSync } from 'node:fs'
import { verifyEpoch } from './verify.mjs'

function read(file) {
  const fd = openSync(file, 'r')
  try {
    const stat = fstatSync(fd)
    if (!stat.isFile() || stat.size > 4194304) throw new Error('SIZE_OR_TYPE')
    return readFileSync(fd)
  } finally {
    closeSync(fd)
  }
}

if (process.argv.length !== 4) {
  console.error('Usage: node src/cli.mjs <epoch.json> <pins.json>')
  process.exitCode = 2
} else {
  try {
    const report = verifyEpoch(read(process.argv[2]), read(process.argv[3]))
    console.log(JSON.stringify(report, null, 2))
  } catch (e) {
    const code = /^[A-Z_]{1,48}$/.test(e.message) ? e.message : 'INVALID_FILE'
    console.error('Rejected', code)
    process.exitCode = 1
  }
}
