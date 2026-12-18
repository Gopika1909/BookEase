import { mkdirSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { digest } from '../state.js'
import type { Accounts, Password } from './accounts.js'

export function localAccounts(): Accounts {
  mkdirSync('.bookease', { recursive: true, mode: 0o700 })
  const db = new DatabaseSync('.bookease/auth.sqlite')
  db.exec(`
    CREATE TABLE IF NOT EXISTS accounts(email TEXT PRIMARY KEY, salt TEXT NOT NULL, hash BLOB NOT NULL);
    CREATE TABLE IF NOT EXISTS resets(email TEXT PRIMARY KEY, digest TEXT UNIQUE NOT NULL, expires INTEGER NOT NULL);
  `)
  const insert = 'INSERT INTO accounts(email,salt,hash) VALUES (?,?,?)'
  return {
    async find(email) {
      return (
        (db.prepare('SELECT salt,hash FROM accounts WHERE email=?').get(email) as Password | undefined) ??
        null
      )
    },
    async register(email, { salt, hash }) {
      return !!db.prepare(insert + ' ON CONFLICT DO NOTHING').run(email, salt, hash).changes
    },
    async reserve(email, reset, cutoff) {
      db.prepare('DELETE FROM resets WHERE expires <= ?').run(Date.now())
      return !!db
        .prepare(
          `INSERT INTO resets(email,digest,expires) VALUES (?,?,?)
        ON CONFLICT(email) DO UPDATE SET digest=excluded.digest,expires=excluded.expires
        WHERE resets.expires<=?`,
        )
        .run(email, reset.digest, reset.expires, cutoff).changes
    },
    async cancel(email, key) {
      db.prepare('DELETE FROM resets WHERE email=? AND digest=?').run(email, key)
    },
    async reset(token, { salt, hash }, now) {
      db.exec('BEGIN IMMEDIATE')
      try {
        const record = db
          .prepare('DELETE FROM resets WHERE digest=? AND expires>? RETURNING email')
          .get(digest(token), now)
        if (record)
          db.prepare(insert + ' ON CONFLICT(email) DO UPDATE SET salt=excluded.salt,hash=excluded.hash').run(
            record.email,
            salt,
            hash,
          )
        db.exec('COMMIT')
        return record ? String(record.email) : null
      } catch (error) {
        db.exec('ROLLBACK')
        throw error
      }
    },
  }
}

