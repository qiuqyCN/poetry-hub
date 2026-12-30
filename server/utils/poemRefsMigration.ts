import type { DatabaseSync } from 'node:sqlite'
import type { Poem } from '#shared/types/poetry'
import { POEM_COLUMNS, type PoemRow, getPoetryDb, mapPoemRow, poemFromClause } from './poemDb'

let migrated = false

interface OldRow {
  rowid: number
  user_id: number
  poem_key: string
  poem_json: string
}

interface ParsedSnapshot {
  title?: unknown
  content?: unknown
  author?: { name?: unknown } | null
}

function parseOldSnapshot(json: string): ParsedSnapshot | null {
  try {
    const parsed = JSON.parse(json)
    return parsed && typeof parsed === 'object' ? parsed as ParsedSnapshot : null
  } catch {
    return null
  }
}

function findMappedPoem(snapshot: ParsedSnapshot): Poem | null {
  const title = typeof snapshot.title === 'string' ? snapshot.title : ''
  const authorName = typeof snapshot.author?.name === 'string' ? snapshot.author.name : ''
  if (!title) return null
  const oldContent = Array.isArray(snapshot.content)
    ? snapshot.content.filter((line): line is string => typeof line === 'string')
    : []
  const db = getPoetryDb()
  const rows = db.prepare(`
    SELECT ${POEM_COLUMNS} ${poemFromClause('zh-Hans')}
    WHERE p.title = ? AND COALESCE(a.name, '') = ?
    LIMIT 20
  `).all(title, authorName) as unknown as PoemRow[]
  const candidates = rows.map(mapPoemRow)
  if (!candidates.length) return null
  if (!oldContent.length) return candidates[0]!
  const oldText = oldContent.join('\n').trim()
  const exact = candidates.find(item => item.content.join('\n').trim() === oldText)
  if (exact) return exact
  const firstLine = oldContent[0]?.trim()
  if (!firstLine) return null
  const byFirstLine = candidates.find(item => (item.content[0] ?? '').trim() === firstLine)
  if (byFirstLine) return byFirstLine
  return candidates.length === 1 ? candidates[0]! : null
}

function lookupSnapshot(json: string, cache: Map<string, Poem | null>): Poem | null {
  const cached = cache.get(json)
  if (cached !== undefined) return cached
  const parsed = parseOldSnapshot(json)
  let mapped: Poem | null = null
  if (parsed) {
    try {
      mapped = findMappedPoem(parsed)
    } catch (error) {
      console.error('[poem-migration] 查询诗词失败', error instanceof Error ? error.message : error)
    }
  }
  cache.set(json, mapped)
  return mapped
}

/**
 * 旧版收藏/足迹/笔记以「作者|标题|首句哈希」为键且快照无 id；
 * 启动首次访问时按本地诗词库补全 id，并把键迁移为 `poem:{id}`（简繁共用）。
 */
export function migratePoemRefs(db: DatabaseSync) {
  if (migrated) return
  migrated = true

  let pending = 0
  for (const table of ['favorites', 'histories', 'notes']) {
    const row = db.prepare(`SELECT COUNT(*) AS c FROM ${table} WHERE poem_key NOT LIKE 'poem:%'`).get() as unknown as { c: number }
    pending += Number(row.c)
  }
  if (!pending) return

  const cache = new Map<string, Poem | null>()
  try {
    db.exec('BEGIN IMMEDIATE')
  } catch (error) {
    console.error('[poem-migration] 开启事务失败', error instanceof Error ? error.message : error)
    return
  }

  try {
    // favorites
    const favoriteRows = db.prepare(`
      SELECT rowid, user_id, poem_key, poem_json FROM favorites WHERE poem_key NOT LIKE 'poem:%'
    `).all() as unknown as OldRow[]
    for (const row of favoriteRows) {
      const poem = lookupSnapshot(row.poem_json, cache)
      if (!poem) continue
      const newKey = `poem:${poem.id}`
      const newJson = JSON.stringify(poem)
      const createdAt = (db.prepare('SELECT created_at FROM favorites WHERE rowid = ?').get(row.rowid) as unknown as { created_at: number }).created_at
      db.prepare(`
        INSERT INTO favorites (user_id, poem_key, poem_json, created_at)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(user_id, poem_key) DO UPDATE SET
          poem_json = CASE WHEN excluded.created_at >= favorites.created_at THEN excluded.poem_json ELSE favorites.poem_json END,
          created_at = MAX(favorites.created_at, excluded.created_at)
      `).run(row.user_id, newKey, newJson, createdAt)
      db.prepare('DELETE FROM favorites WHERE rowid = ?').run(row.rowid)
    }

    // histories
    const historyRows = db.prepare(`
      SELECT rowid, user_id, poem_key, poem_json FROM histories WHERE poem_key NOT LIKE 'poem:%'
    `).all() as unknown as OldRow[]
    for (const row of historyRows) {
      const poem = lookupSnapshot(row.poem_json, cache)
      if (!poem) continue
      const newKey = `poem:${poem.id}`
      const newJson = JSON.stringify(poem)
      const viewedAt = (db.prepare('SELECT viewed_at FROM histories WHERE rowid = ?').get(row.rowid) as unknown as { viewed_at: number }).viewed_at
      db.prepare(`
        INSERT INTO histories (user_id, poem_key, poem_json, viewed_at)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(user_id, poem_key) DO UPDATE SET
          poem_json = CASE WHEN excluded.viewed_at >= histories.viewed_at THEN excluded.poem_json ELSE histories.poem_json END,
          viewed_at = MAX(histories.viewed_at, excluded.viewed_at)
      `).run(row.user_id, newKey, newJson, viewedAt)
      db.prepare('DELETE FROM histories WHERE rowid = ?').run(row.rowid)
    }

    // notes（合并时保留更新时间较新的笔记内容）
    const noteRows = db.prepare(`
      SELECT rowid, user_id, poem_key, poem_json, content, created_at, updated_at
      FROM notes WHERE poem_key NOT LIKE 'poem:%'
    `).all() as unknown as (OldRow & { content: string; created_at: number; updated_at: number })[]
    for (const row of noteRows) {
      const poem = lookupSnapshot(row.poem_json, cache)
      if (!poem) continue
      const newKey = `poem:${poem.id}`
      const newJson = JSON.stringify(poem)
      const existing = db.prepare(`
        SELECT content, created_at, updated_at FROM notes WHERE user_id = ? AND poem_key = ?
      `).get(row.user_id, newKey) as unknown as { content: string; created_at: number; updated_at: number } | undefined
      if (existing) {
        if (row.updated_at > existing.updated_at) {
          db.prepare(`
            UPDATE notes SET poem_json = ?, content = ?, created_at = ?, updated_at = ?
            WHERE user_id = ? AND poem_key = ?
          `).run(newJson, row.content, row.created_at, row.updated_at, row.user_id, newKey)
        }
      } else {
        db.prepare(`
          INSERT INTO notes (user_id, poem_key, poem_json, content, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?)
        `).run(row.user_id, newKey, newJson, row.content, row.created_at, row.updated_at)
      }
      db.prepare('DELETE FROM notes WHERE rowid = ?').run(row.rowid)
    }

    db.exec('COMMIT')
  } catch (error) {
    try {
      db.exec('ROLLBACK')
    } catch {
      // 忽略回滚失败
    }
    console.error('[poem-migration] 迁移失败', error instanceof Error ? error.message : error)
  }
}
