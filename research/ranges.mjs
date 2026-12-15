import { fileURLToPath } from 'node:url'

// Conservative absolute bounds for the integer relation. Does not implement
// field gadgets or prove modular soundness of any concrete constraint system.
export function ranges() {
  const size = 1000000n, price = 1000000000000n, funding = 1000000000n
  const bps = 10000n, count = 1024n
  const notional = size * price
  const feeDividend = notional * bps + 9999n
  const legFee = feeDividend / 10000n
  const slot = size * (price + 2n * funding) + 2n * legFee
  const path = slot * count
  const contrast = 2n * path
  const threeContrasts = 3n * contrast
  const values = {notional, feeDividend, legFee, slot, path, contrast, threeContrasts}
  return Object.fromEntries(Object.entries(values).map(([name,value]) => [
    name, {absBound:String(value), signedBits:1 + value.toString(2).length}
  ]))
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  console.log(JSON.stringify(ranges(),null,2))
}
