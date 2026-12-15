import { readFileSync } from 'node:fs'
import { verifyEpoch } from '../src/verify.mjs'

// Tight bounds on a sum after exactly k deletions, for fixed separable
// scores. Invalid for stateful portfolios with path-dependent cash flows.
export function frontier(slots, metric) {
  const values = slots.map(s => BigInt(s[metric]))
  const total = values.reduce((a, b) => a + b, 0n)
  values.sort((a, b) => a === b ? 0 : a < b ? -1 : 1)
  let min = total, max = total
  return values.map((value, k) => {
    const row = { removed: k, min: String(min), max: String(max) }
    min -= values[values.length - 1 - k]
    max -= value
    return row
  })
}

export function sensitivity() {
  const read = name => readFileSync(new URL('../examples/' + name, import.meta.url))
  const {slots} = verifyEpoch(read('epoch.json'), read('pins.json'))
  return { unit: 'microUSD', agent: frontier(slots, 'agent'),
    management: frontier(slots, 'management') }
}

// One SVG with diverging intervals drawn on a common scale. Text and
// values are generated from the authenticated synthetic fixture.
export function chart() {
  const s = sensitivity()
  const pieces = [
    '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="355" viewBox="0 0 900 355" role="img" aria-labelledby="t d">',
    '<title id="t">How selective disclosure changes the sign</title>',
    '<desc id="d">With one synthetic slot removed, both net P and L and the effect of early exits can change sign.</desc>',
    '<rect width="900" height="355" rx="14" fill="#101315"/>',
    '<g fill="#f3f5f6" font-family="system-ui,sans-serif">',
    '<text x="34" y="40" font-weight="600" font-size="21">How much can the headline change?</text>',
    '<text x="34" y="66" fill="#b0bdc6" font-size="14">Range of possible sums after deleting exactly k slots from the same 12-slot synthetic evaluation</text>'
  ]
  const x = n => Math.round((470 + Number(n) / 50000) * 100) / 100
  const label = n => (n > 0 ? '+' : '') + (n / 1e6).toFixed(2)
  for (const i of [-15, -10, -5, 0, 5, 10, 15]) {
    const a = x(i * 1e6)
    pieces.push('<path d="M' + a + ' 97V310" stroke="' + (i ? '#293137' : '#afb8be') + '"/>',
      '<text x="' + a + '" y="329" text-anchor="middle" fill="#b0bdc6" font-size="12">' + i + '</text>')
  }
  for (const [name, top, color, rows] of [
    ['Net P&amp;L', 105, '#62d8b3', s.agent],
    ['Exit effect', 222, '#97b9ff', s.management]
  ]) {
    pieces.push('<text x="34" y="' + top + '" font-weight="600" font-size="15">' + name + '</text>')
    for (const {removed, min, max} of rows.slice(0, 3)) {
      const y = top + 23 + 26 * removed
      pieces.push('<text x="34" y="' + (y + 4) + '" font-size="13" fill="#b0bdc6">k = ' + removed + '</text>',
        '<path d="M' + x(min) + ' ' + y + 'H' + x(max) + '" stroke="' + color + '" stroke-width="5"/>')
      for (const bound of new Set([min, max])) {
        const left = bound === min && min !== max
        pieces.push('<circle cx="' + x(bound) + '" cy="' + y + '" r="5" fill="' + color + '"/>',
          '<rect x="' + (x(bound) + (left ? -60 : 8)) + '" y="' + (y - 10) + '" width="52" height="20" fill="#101315"/>',
          '<text x="' + (x(bound) + (left ? -11 : 11)) + '" y="' + (y + 4) + '" text-anchor="' +
          (left ? 'end' : 'start') + '" font-size="13">' + label(Number(bound)) + '</text>')
      }
    }
  }
  pieces.push('<text x="840" y="329" font-size="13">USD</text>', '</g>', '</svg>')
  return pieces.join('\n') + '\n'
}
