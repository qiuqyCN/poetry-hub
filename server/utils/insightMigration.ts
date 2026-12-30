import type { DatabaseSync } from 'node:sqlite'
import { poemContentHash, poemInsightKey } from '#shared/utils/poem'
import { toHansText } from './insightConvert'
import { getPoemById } from './poemRepository'

let migrated = false

interface OldInsightRow {
  poem_key: string
  content_hash: string
  title: string
  author: string | null
  translation: string
  appreciation: string
  annotations_json: string
}

function simplifyAnnotations(raw: string) {
  try {
    const data = JSON.parse(raw)
    if (!Array.isArray(data)) return raw
    const result: { term: string; note: string }[] = []
    for (const item of data) {
      if (!item || typeof item !== 'object') continue
      const record = item as Record<string, unknown>
      if (typeof record.term !== 'string' || typeof record.note !== 'string') continue
      result.push({ term: toHansText(record.term), note: toHansText(record.note) })
    }
    return JSON.stringify(result)
  } catch {
    return raw
  }
}

/**
 * 旧版赏析按 poem:{id}:zh-Hans / poem:{id}:zh-Hant 分别缓存；
 * 统一迁移为 poem:{id} 并只保留简体内容。
 */
export function migratePoemInsights(db: DatabaseSync) {
  if (migrated) return
  migrated = true

  let rows: OldInsightRow[]
  try {
    rows = db.prepare(`
      SELECT poem_key, content_hash, title, author, translation, appreciation, annotations_json
      FROM poem_insights
      WHERE poem_key LIKE 'poem:%:zh-Hans' OR poem_key LIKE 'poem:%:zh-Hant'
    `).all() as unknown as OldInsightRow[]
  } catch (error) {
    console.error('[insight-migration] 读取旧缓存失败', error instanceof Error ? error.message : error)
    return
  }
  if (!rows.length) return

  try {
    db.exec('BEGIN IMMEDIATE')
  } catch (error) {
    console.error('[insight-migration] 开启事务失败', error instanceof Error ? error.message : error)
    return
  }

  try {
    const grouped = new Map<number, { hans?: OldInsightRow; hant?: OldInsightRow }>()
    for (const row of rows) {
      const match = /^poem:(\d+):(zh-Hans|zh-Hant)$/.exec(row.poem_key)
      if (!match) continue
      const id = Number(match[1])
      const entry = grouped.get(id) ?? {}
      if (match[2] === 'zh-Hans') entry.hans = row
      else entry.hant = row
      grouped.set(id, entry)
    }

    for (const [id, { hans, hant }] of grouped) {
      const canonicalKey = `poem:${id}`
      const hansKey = `poem:${id}:zh-Hans`
      const hantKey = `poem:${id}:zh-Hant`
      const exists = db.prepare('SELECT 1 AS ok FROM poem_insights WHERE poem_key = ?').get(canonicalKey)

      if (exists) {
        db.prepare('DELETE FROM poem_insights WHERE poem_key IN (?, ?)').run(hansKey, hantKey)
        continue
      }

      if (hans) {
        db.prepare('UPDATE poem_insights SET poem_key = ? WHERE poem_key = ?').run(canonicalKey, hans.poem_key)
        db.prepare('DELETE FROM poem_insights WHERE poem_key = ?').run(hantKey)
        continue
      }

      if (hant) {
        const poem = getPoemById('zh-Hans', id)
        if (!poem) {
          db.prepare('DELETE FROM poem_insights WHERE poem_key = ?').run(hant.poem_key)
          continue
        }
        db.prepare(`
          UPDATE poem_insights SET
            poem_key = ?,
            content_hash = ?,
            title = ?,
            author = ?,
            translation = ?,
            appreciation = ?,
            annotations_json = ?
          WHERE poem_key = ?
        `).run(
          poemInsightKey(poem),
          poemContentHash(poem),
          toHansText(hant.title),
          hant.author ? toHansText(hant.author) : null,
          toHansText(hant.translation),
          toHansText(hant.appreciation),
          simplifyAnnotations(hant.annotations_json),
          hant.poem_key,
        )
      }
    }

    db.exec('COMMIT')
  } catch (error) {
    try {
      db.exec('ROLLBACK')
    } catch {
      // 忽略回滚失败
    }
    console.error('[insight-migration] 迁移失败', error instanceof Error ? error.message : error)
  }
}
