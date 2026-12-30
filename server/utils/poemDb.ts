import { existsSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import type { Poem, PoetryLang } from '#shared/types/poetry'

/** 诗词库只读连接；文件更新（mtime/size 变化）后自动重连 */
let connection: DatabaseSync | null = null
let connectionKey = ''
let schemaChecked = false

function resolvePoetryDbPath() {
  return resolve(process.env.POETRY_DB_PATH || 'data/poetry.db')
}

export function poetryDataError(message = '诗词数据暂不可用，请稍后再试') {
  return createError({ statusCode: 503, statusMessage: message, message })
}

/** 统一解析 lang 参数，默认简体中文 */
export function normalizePoetryLang(input: unknown): PoetryLang {
  if (typeof input !== 'string') return 'zh-Hans'
  const value = input.trim().toLowerCase()
  if (value === 'zh-hant' || value === 'zh-tw' || value === 'zh-hk' || value === 'hant') return 'zh-Hant'
  return 'zh-Hans'
}

/** 简繁数据表后缀（库内 ID 一一对应） */
export function tableSuffix(lang: PoetryLang) {
  return lang === 'zh-Hant' ? 'zh_hant' : 'zh_hans'
}

const REQUIRED_TABLES = [
  'poems_zh_hans', 'poems_zh_hant',
  'authors_zh_hans', 'authors_zh_hant',
  'dynasties_zh_hans', 'dynasties_zh_hant',
  'poetry_types_zh_hans', 'poetry_types_zh_hant',
  'poems_fts_zh_hans', 'poems_fts_zh_hant',
  'poem_char_index_zh_hans', 'poem_char_index_zh_hant',
]

export function getPoetryDb(): DatabaseSync {
  const path = resolvePoetryDbPath()
  let stat
  try {
    stat = statSync(path)
  } catch {
    console.error('[poetry-db] 数据库文件不存在', path)
    throw poetryDataError()
  }

  const key = `${path}:${stat.mtimeMs}:${stat.size}`
  if (connection && connectionKey === key) return connection

  if (connection) {
    try {
      connection.close()
    } catch {
      // 忽略关闭旧连接失败
    }
    connection = null
    connectionKey = ''
    schemaChecked = false
  }

  try {
    connection = new DatabaseSync(path, { readOnly: true })
    connection.exec('PRAGMA query_only = ON; PRAGMA busy_timeout = 2000;')
    connectionKey = key
  } catch (error) {
    console.error('[poetry-db] 打开数据库失败', error instanceof Error ? error.message : error)
    connection = null
    throw poetryDataError()
  }

  if (!schemaChecked) {
    const rows = connection.prepare("SELECT name FROM sqlite_master WHERE type IN ('table', 'view')").all() as { name: string }[]
    const names = new Set(rows.map(row => row.name))
    const missing = REQUIRED_TABLES.filter(name => !names.has(name))
    if (missing.length) {
      console.error('[poetry-db] 数据库结构不完整，缺少表', missing.join(', '))
      connection.close()
      connection = null
      connectionKey = ''
      throw poetryDataError('诗词数据版本不兼容，请更新数据库文件')
    }
    schemaChecked = true
  }

  return connection
}

export function poetryDbExists() {
  return existsSync(resolvePoetryDbPath())
}

/** 诗词库文件的最后修改时间，用于 sitemap 的 lastmod */
export function getPoetryDbLastmod() {
  try {
    return statSync(resolvePoetryDbPath()).mtime.toISOString()
  } catch {
    return undefined
  }
}

/** 诗词列表通用查询字段与表连接 */
export function poemFromClause(lang: PoetryLang) {
  const s = tableSuffix(lang)
  return `
    FROM poems_${s} p
    LEFT JOIN authors_${s} a ON a.id = p.author_id
    LEFT JOIN dynasties_${s} d ON d.id = p.dynasty_id
    LEFT JOIN poetry_types_${s} t ON t.id = p.type_id
  `
}

export const POEM_COLUMNS = `
  p.id, p.title, p.content, p.anthology,
  p.author_id, a.name AS author_name,
  p.dynasty_id, d.name AS dynasty_name, d.name_en AS dynasty_name_en,
  d.start_year AS dynasty_start_year, d.end_year AS dynasty_end_year,
  p.type_id, t.name AS type_name, t.category AS type_category,
  t.lines AS type_lines, t.chars_per_line AS type_chars_per_line,
  t.description AS type_description
`

export interface PoemRow {
  id: number
  title: string
  content: string
  anthology: number
  author_id: number | null
  author_name: string | null
  dynasty_id: number | null
  dynasty_name: string | null
  dynasty_name_en: string | null
  dynasty_start_year: number | null
  dynasty_end_year: number | null
  type_id: number | null
  type_name: string | null
  type_category: string | null
  type_lines: number | null
  type_chars_per_line: number | null
  type_description: string | null
}

function parseContent(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.filter((line): line is string => typeof line === 'string')
  if (typeof raw !== 'string') return []
  try {
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed)) return parsed.filter((line): line is string => typeof line === 'string')
  } catch {
    // 兼容历史换行文本
  }
  return raw.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
}

/** 把数据库行映射为前端统一的 Poem 结构（含稳定 id） */
export function mapPoemRow(row: PoemRow): Poem {
  return {
    id: Number(row.id),
    title: row.title,
    content: parseContent(row.content),
    author: row.author_id
      ? { id: Number(row.author_id), name: row.author_name ?? '' }
      : null,
    dynasty: row.dynasty_id
      ? {
          id: Number(row.dynasty_id),
          name: row.dynasty_name ?? '',
          name_en: row.dynasty_name_en ?? null,
          start_year: row.dynasty_start_year ?? null,
          end_year: row.dynasty_end_year ?? null,
        }
      : null,
    type: row.type_id
      ? {
          id: Number(row.type_id),
          name: row.type_name ?? '',
          category: row.type_category ?? '',
          lines: row.type_lines ?? null,
          chars_per_line: row.type_chars_per_line ?? null,
          description: row.type_description ?? null,
        }
      : null,
  }
}

/** 游标格式与上游一致：base64("poem:<最后一条 id>") */
export function encodePoemCursor(id: number) {
  return Buffer.from(`poem:${id}`, 'utf8').toString('base64url')
}

export function decodePoemCursor(cursor: string): number | null {
  if (!cursor) return null
  try {
    const text = Buffer.from(cursor, 'base64url').toString('utf8')
    const match = /^poem:(\d+)$/.exec(text)
    if (!match) return null
    const id = Number(match[1])
    return Number.isSafeInteger(id) && id > 0 ? id : null
  } catch {
    return null
  }
}

/** 转义 LIKE 通配符，避免用户输入 % _ 当通配符 */
export function escapeLike(value: string) {
  return value.replace(/[\\%_]/g, char => `\\${char}`)
}

export interface PoemFilter {
  dynasty?: string
  dynastyId?: string | number
  typeName?: string
  typeId?: string | number
  author?: string
  authorId?: string | number
}

export interface BuiltFilter {
  conditions: string[]
  params: (string | number)[]
}

/** 构建诗词筛选 WHERE 条件（只涉及 poems 表 p，名称筛选走子查询以命中 ID 索引） */
export function buildPoemFilter(lang: PoetryLang, filter: PoemFilter): BuiltFilter {
  const s = tableSuffix(lang)
  const conditions: string[] = []
  const params: (string | number)[] = []

  const dynastyId = Number(filter.dynastyId)
  if (Number.isInteger(dynastyId) && dynastyId > 0) {
    conditions.push('p.dynasty_id = ?')
    params.push(dynastyId)
  } else if (filter.dynasty) {
    conditions.push(`p.dynasty_id IN (SELECT id FROM dynasties_${s} WHERE name = ?)`)
    params.push(filter.dynasty)
  }

  const typeId = Number(filter.typeId)
  if (Number.isInteger(typeId) && typeId > 0) {
    conditions.push('p.type_id = ?')
    params.push(typeId)
  } else if (filter.typeName) {
    conditions.push(`p.type_id IN (SELECT id FROM poetry_types_${s} WHERE name = ?)`)
    params.push(filter.typeName)
  }

  const authorId = Number(filter.authorId)
  if (Number.isInteger(authorId) && authorId > 0) {
    conditions.push('p.author_id = ?')
    params.push(authorId)
  } else if (filter.author) {
    conditions.push(`p.author_id IN (SELECT id FROM authors_${s} WHERE name = ?)`)
    params.push(filter.author)
  }

  return { conditions, params }
}
