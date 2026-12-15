import { fileURLToPath } from 'node:url'

// Finite set-intersection model. Each bit denotes one registered public key.
// A Byzantine voter can sign both branches. An honest voter can sign at most one.
const pop = n => n.toString(2).replaceAll('0', '').length
export function enumerate(n, q, f) {
  if (![n,q,f].every(Number.isInteger) || n < 1 || n > 8 || q < 1 || q > n ||
      f < 0 || f >= n) throw Error('MODEL_SIZE')
  const masks = Array.from({length: 2 ** n}, (_, i) => i)
  const quorums = masks.filter(m => pop(m) === q)
  const faulty = masks.filter(m => pop(m) <= f)
  let branches = 0, conflicts = 0, minHonest = n
  let counterexample = null
  for (const bad of faulty) {
    for (const a of quorums) for (const b of quorums) {
      branches++
      const honest = pop(a & b & ~bad)
      minHonest = Math.min(minHonest, honest)
      if (!honest) {
        conflicts++
        counterexample ??= {bad, a, b}
      }
    }
  }
  return { n, q, f, branches, conflicts, minHonest,
    availableWithSilentFaults: q <= n - f, counterexample }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  console.log(JSON.stringify([enumerate(4,3,1), enumerate(4,2,1),
    enumerate(4,3,2), enumerate(4,4,1)], null, 2))
}
