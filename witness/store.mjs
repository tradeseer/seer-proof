import { createPrivateKey, createPublicKey, generateKeyPairSync, sign } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { mkdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { check, canonical, frame } from '../src/encoding.mjs'
import { policy, eventHash, validateSubmission, windowFor, inspect, reconcile } from './policy.mjs'

const filename = dir => join(dir, 'state.sqlite')
function connect(dir) {
  const db = new DatabaseSync(filename(dir))
  db.exec('PRAGMA busy_timeout=5000; PRAGMA synchronous=FULL; PRAGMA fullfsync=ON;')
  return db
}

// One fresh directory and one independent signing identity per experiment.
// Run under the witness owner's account. Never export the database.
export function initialize(dir) {
  mkdirSync(dir, { mode: 0o700 })
  const db = connect(dir)
  try {
    db.exec(`
      CREATE TABLE identity(id INTEGER PRIMARY KEY CHECK(id=1), seed BLOB NOT NULL,
        config TEXT, last_ms INTEGER NOT NULL);
      CREATE TABLE votes(seq INTEGER PRIMARY KEY, value TEXT NOT NULL,
        time INTEGER NOT NULL, sig TEXT NOT NULL);
    `)
    const pair = generateKeyPairSync('ed25519')
    db.prepare('INSERT INTO identity VALUES(1,?,NULL,0)').run(
      pair.privateKey.export({format: 'der', type: 'pkcs8'}))
    return raw(pair.publicKey)
  } finally { db.close() }
}

function raw(pub) {
  return pub.export({ format: 'der', type: 'spki' }).subarray(-32).toString('hex')
}

// clock is an internal dependency for deterministic tests. The worker always
// uses its own Date.now and accepts no client-supplied receipt timestamps.
export function openObserver(dir, clock = Date.now) {
  check(existsSync(filename(dir)), 'NOT_INITIALIZED')
  const db = connect(dir)
  const key = createPrivateKey({
    key: Buffer.from(db.prepare('SELECT seed FROM identity').get().seed),
    format: 'der', type: 'pkcs8'
  })
  const pub = raw(createPublicKey(key))
  const read = seq => db.prepare('SELECT * FROM votes WHERE seq=?').get(seq)
  const journal = () => ({ pub, receipts: db.prepare('SELECT * FROM votes ORDER BY seq')
    .all().map(row => ({...row})) })

  function run(command) {
    db.exec('BEGIN IMMEDIATE')
    try {
      const state = db.prepare('SELECT config, last_ms FROM identity').get()
      const now = clock()
      check(Number.isSafeInteger(now) && now >= state.last_ms, 'CLOCK_ROLLBACK')
      const enrolling = command.op === 'enroll'
      check(enrolling || state.config, 'NOT_ENROLLED')
      const config = enrolling ? command.config : JSON.parse(state.config)
      const p = policy(config)
      check(p.observers.includes(pub), 'NOT_IN_ROSTER')
      const write = (seq, value) => {
        const old = read(seq)
        if (old) {
          check(old.value === value, 'EQUIVOCATION')
          return { ...old }
        }
        const body = { scope: p.scope, pub, seq, value, time: now }
        const sig = sign(null, frame('observer/vote', body), key).toString('hex')
        db.prepare('INSERT INTO votes VALUES (?,?,?,?)').run(seq, value, now, sig)
        return { seq, value, time: now, sig }
      }

      let result
      if (enrolling) {
        check(!state.config && now < p.plan.start, 'ENROLLMENT')
        db.prepare('UPDATE identity SET config=?').run(canonical(config))
        result = write(-1, p.registration)
      } else {
        // Close elapsed windows independently of any explanation by the issuer.
        // On restart, missed windows become absent and cannot receive late votes.
        let next = db.prepare('SELECT max(seq) AS n FROM votes').get().n + 1
        while (next < p.total && now >= windowFor(p, next).until) {
          write(next++, 'absent')
        }
        if (command.op === 'observe') {
          const e = command.event
          const { from, until } = validateSubmission(p, e)
          const value = eventHash(e)
          if (!read(e.seq)) check(e.seq === next && now >= from && now < until, 'WINDOW')
          result = write(e.seq, value)
        } else if (command.op === 'seal') {
          check(now >= p.end, 'EARLY_SEAL')
          const opened = inspect(p, command.bundle, command.pins)
          reconcile(p, journal(), opened)
          result = write(p.total, opened.report.checkpoint)
        } else if (command.op === 'export') {
          result = journal()
        } else {
          check(command.op === 'tick', 'COMMAND')
          result = next
        }
      }
      db.prepare('UPDATE identity SET last_ms=?').run(now)
      db.exec('COMMIT')
      return result
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }
  return { run, close: () => db.close() }
}
