// Presentation only. Piped transcripts remain plain text.
const color = (code, text) => process.stdout.isTTY && !process.env.NO_COLOR
  ? '\x1b[' + code + 'm' + text + '\x1b[0m' : text

export const mint = text => color(32, text)
export const coral = text => color(31, text)
export const gold = text => color(33, text)
export const muted = text => color(90, text)
export const heading = text => color('1;36', text)

export function usd(micro) {
  const value = BigInt(micro)
  const digits = (value < 0n ? -value : value).toString().padStart(7, '0')
  const fraction = digits.slice(-6).replace(/0{1,2}$/, '')
  const amount = digits.slice(0, -6) + '.' + fraction
  return value < 0n ? coral('-' + amount) : value > 0n ? mint('+' + amount) : amount
}

export function receipt(proof, action) {
  const seq = String(proof.seq).padStart(2, '0')
  console.log('  ' + muted(seq) + '  ' + action.toUpperCase().padEnd(10) +
    gold(proof.value.slice(0, 10)) + '    ' + mint(proof.voters.length + ' sigs'))
}

export function comparison({ original, reissued, match, dispute, before, after, refused }) {
  console.log()
  console.log(heading('  HISTORY      NET USD    RECEIPT'))
  console.log('  Original     ' + usd(original) + '    ' + mint(match.status))
  console.log('  Reissued     ' + usd(reissued) + '    ' + coral(dispute.status))
  console.log()
  console.log(gold('  #' + String(dispute.seq).padStart(2, '0')) +
    '  ' + before.toUpperCase() + ' -> ' + after.toUpperCase() + '    ' + coral(refused + ' refused'))
}
