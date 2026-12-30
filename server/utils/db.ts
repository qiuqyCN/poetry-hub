import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { migratePoemInsights } from './insightMigration'
import { migratePoemRefs } from './poemRefsMigration'

let db: DatabaseSync | null = null

function resolveDbPath() {
  return resolve(process.env.APP_DATABASE_PATH || 'data/app.db')
}

/** 应用数据库：用户、会话、收藏、足迹、笔记、重置密码令牌、译文赏析缓存 */
export function useDb(): DatabaseSync {
  if (db) return db

  const path = resolveDbPath()
  mkdirSync(dirname(path), { recursive: true })
  db = new DatabaseSync(path)
  db.exec('PRAGMA journal_mode = WAL;')
  db.exec('PRAGMA foreign_keys = ON;')
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE COLLATE NOCASE,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      nickname TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

    CREATE TABLE IF NOT EXISTS password_resets (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL,
      used_at INTEGER,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS favorites (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      poem_key TEXT NOT NULL,
      poem_json TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (user_id, poem_key)
    );

    CREATE TABLE IF NOT EXISTS histories (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      poem_key TEXT NOT NULL,
      poem_json TEXT NOT NULL,
      viewed_at INTEGER NOT NULL,
      PRIMARY KEY (user_id, poem_key)
    );

    CREATE TABLE IF NOT EXISTS notes (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      poem_key TEXT NOT NULL,
      poem_json TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      PRIMARY KEY (user_id, poem_key)
    );

    CREATE TABLE IF NOT EXISTS poem_insights (
      poem_key TEXT PRIMARY KEY,
      content_hash TEXT NOT NULL,
      title TEXT NOT NULL,
      author TEXT,
      translation TEXT NOT NULL,
      appreciation TEXT NOT NULL,
      annotations_json TEXT NOT NULL,
      model TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
  `)
  migratePoemRefs(db)
  migratePoemInsights(db)
  return db
}
