import type { Poem, PoetryLang } from '#shared/types/poetry'
import type { FavoriteEntry, HistoryEntry, NoteEntry } from '#shared/types/user'
import { getPoemById } from './poemRepository'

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
    return { id: 0, title: '未知诗词', content: ['内容暂不可用'], author: null, dynasty: null, type: null }
  }
}

/** 账号里的诗词快照按当前语言重取正文，简繁切换后同诗同 id 展示对应版本 */
export function localizePoemSnapshot(poem: Poem, lang: PoetryLang): Poem {
  if (!poem.id) return poem
  try {
    return getPoemById(lang, poem.id) ?? poem
  } catch {
    return poem
  }
}

export function mapFavorite(row: FavoriteRow, lang: PoetryLang = 'zh-Hans'): FavoriteEntry {
  return { key: row.poem_key, poem: localizePoemSnapshot(parsePoemJson(row.poem_json), lang), createdAt: row.created_at }
}

export function mapHistory(row: HistoryRow, lang: PoetryLang = 'zh-Hans'): HistoryEntry {
  return { key: row.poem_key, poem: localizePoemSnapshot(parsePoemJson(row.poem_json), lang), viewedAt: row.viewed_at }
}

export function mapNote(row: NoteRow, lang: PoetryLang = 'zh-Hans'): NoteEntry {
  return {
    key: row.poem_key,
    poem: localizePoemSnapshot(parsePoemJson(row.poem_json), lang),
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
