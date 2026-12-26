import type { Poem } from '#shared/types/poetry'
import type { FavoriteEntry, HistoryEntry, NoteEntry } from '#shared/types/user'

export interface FavoriteRow {
  poem_key: string
  poem_json: string
  created_at: number
}

export interface HistoryRow {
  poem_key: string
  poem_json: string
  viewed_at: number
}

export interface NoteRow {
  poem_key: string
  poem_json: string
  content: string
  created_at: number
  updated_at: number
}

function parsePoemJson(json: string): Poem {
  try {
    return JSON.parse(json) as Poem
  } catch {
    return { title: '未知诗词', content: ['内容暂不可用'], author: null, dynasty: null, type: null }
  }
}

export function mapFavorite(row: FavoriteRow): FavoriteEntry {
  return { key: row.poem_key, poem: parsePoemJson(row.poem_json), createdAt: row.created_at }
}

export function mapHistory(row: HistoryRow): HistoryEntry {
  return { key: row.poem_key, poem: parsePoemJson(row.poem_json), viewedAt: row.viewed_at }
}

export function mapNote(row: NoteRow): NoteEntry {
  return {
    key: row.poem_key,
    poem: parsePoemJson(row.poem_json),
    content: row.content,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export function countRows(table: 'favorites' | 'histories' | 'notes', userId: number) {
  const row = useDb().prepare(`SELECT COUNT(*) AS c FROM ${table} WHERE user_id = ?`)
    .get(userId) as unknown as { c: number }
  return Number(row.c)
}
