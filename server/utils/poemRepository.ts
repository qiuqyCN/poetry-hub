import type {
  AuthorDetailResponse,
  AuthorListResponse,
  AuthorWithStats,
  DynastyListResponse,
  DynastyWithStats,
  Poem,
  PoemListResponse,
  PoetryLang,
  PoetryTypeListResponse,
  PoetryTypeWithStats,
  SearchScope,
  Statistics,
} from '#shared/types/poetry'
import {
  POEM_COLUMNS,
  type PoemFilter,
  type PoemRow,
  buildPoemFilter,
  decodePoemCursor,
  encodePoemCursor,
  escapeLike,
  getPoetryDb,
  mapPoemRow,
  poemFromClause,
  tableSuffix,
} from './poemDb'

const MAX_SEARCH_RESULTS = 10_000

function invalidQuery(message: string) {
  return createError({ statusCode: 400, statusMessage: message, message })
}

function parsePage(value: unknown, fallback = 1) {
  const page = Math.floor(Number(value))
  return Number.isFinite(page) && page > 0 ? page : fallback
}

function parsePageSize(value: unknown, fallback: number, max = 100) {
  const size = Math.floor(Number(value))
  return Number.isFinite(size) && size > 0 ? Math.min(size, max) : fallback
}

function ftsFromClause(lang: PoetryLang) {
  const s = tableSuffix(lang)
  return `
    FROM poems_fts_${s}
    JOIN poems_${s} p ON p.id = poems_fts_${s}.rowid
    LEFT JOIN authors_${s} a ON a.id = p.author_id
    LEFT JOIN dynasties_${s} d ON d.id = p.dynasty_id
    LEFT JOIN poetry_types_${s} t ON t.id = p.type_id
  `
}

function ftsCountFromClause(lang: PoetryLang) {
  const s = tableSuffix(lang)
  return `
    FROM poems_fts_${s}
    JOIN poems_${s} p ON p.id = poems_fts_${s}.rowid
  `
}

/** 从作者表出发的查询连接，命中作者名索引与作品 author_id 索引 */
function authorFromClause(lang: PoetryLang, withNames = true) {
  const s = tableSuffix(lang)
  const extra = withNames
    ? `
      LEFT JOIN dynasties_${s} d ON d.id = p.dynasty_id
      LEFT JOIN poetry_types_${s} t ON t.id = p.type_id
    `
    : ''
  return `
    FROM authors_${s} a
    JOIN poems_${s} p ON p.author_id = a.id
    ${extra}
  `
}

function minimalFromClause(lang: PoetryLang) {
  return `FROM poems_${tableSuffix(lang)} p`
}

function ftsTable(lang: PoetryLang) {
  return `poems_fts_${tableSuffix(lang)}`
}

/** 规范化搜索词并构造 FTS5 短语查询（trigram 适合子串匹配） */
function normalizeKeyword(input: unknown) {
  if (typeof input !== 'string') return ''
  const value = input.trim()
  if (!value) return ''
  return Array.from(value).slice(0, 60).join('')
}

function ftsPhrase(tokens: string[]) {
  return tokens
    .map(token => `"${token.replace(/"/g, '""')}"`)
    .join(' AND ')
}

function tokenizeKeyword(keyword: string) {
  return keyword.split(/\s+/).filter(Boolean)
}

function isLongKeyword(keyword: string) {
  return Array.from(keyword).length >= 3 && !keyword.includes(' ')
}

/** 构建统一的排序表达式与参数 */
function buildScore(q: string, includeAuthor: boolean) {
  const like = `%${escapeLike(q)}%`
  const prefix = `${escapeLike(q)}%`
  const cipaiPrefix = `${escapeLike(q)}·%`
  if (includeAuthor) {
    return {
      sql: `(
        CASE
          WHEN p.title = ? THEN 100
          WHEN p.title LIKE ? ESCAPE '\\' THEN 95
          WHEN p.title LIKE ? ESCAPE '\\' THEN 80
          WHEN p.title LIKE ? ESCAPE '\\' THEN 60
          WHEN a.name = ? THEN 50
          WHEN a.name LIKE ? ESCAPE '\\' THEN 40
          ELSE 20
        END + CASE WHEN p.anthology > 0 THEN 10 ELSE 0 END
      )`,
      params: [q, cipaiPrefix, prefix, like, q, like],
    }
  }
  return {
    sql: `(
      CASE
        WHEN p.title = ? THEN 100
        WHEN p.title LIKE ? ESCAPE '\\' THEN 95
        WHEN p.title LIKE ? ESCAPE '\\' THEN 80
        WHEN p.title LIKE ? ESCAPE '\\' THEN 60
        ELSE 20
      END + CASE WHEN p.anthology > 0 THEN 10 ELSE 0 END
    )`,
    params: [q, cipaiPrefix, prefix, like],
  }
}

function buildTitleScore(q: string) {
  const like = `%${escapeLike(q)}%`
  const prefix = `${escapeLike(q)}%`
  const cipaiPrefix = `${escapeLike(q)}·%`
  return {
    sql: `(
      CASE
        WHEN p.title = ? THEN 100
        WHEN p.title LIKE ? ESCAPE '\\' THEN 95
        WHEN p.title LIKE ? ESCAPE '\\' THEN 80
        WHEN p.title LIKE ? ESCAPE '\\' THEN 60
        ELSE 20
      END + CASE WHEN p.anthology > 0 THEN 10 ELSE 0 END
    )`,
    params: [q, cipaiPrefix, prefix, like],
  }
}

function buildAuthorScore(q: string) {
  const like = `%${escapeLike(q)}%`
  const prefix = `${escapeLike(q)}%`
  return {
    sql: `(
      CASE
        WHEN a.name = ? THEN 100
        WHEN a.name LIKE ? ESCAPE '\\' THEN 80
        WHEN a.name LIKE ? ESCAPE '\\' THEN 60
        ELSE 40
      END + CASE WHEN p.anthology > 0 THEN 10 ELSE 0 END
    )`,
    params: [q, prefix, like],
  }
}

function countWithWhere(fromSql: string, conditions: string[], params: (string | number)[], cap?: number) {
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''
  const db = getPoetryDb()
  if (cap) {
    const row = db.prepare(`
      SELECT COUNT(*) AS c FROM (SELECT 1 ${fromSql} ${where} LIMIT ?)
    `).get(...params, cap) as unknown as { c: number }
    return Number(row.c)
  }
  const row = db.prepare(`SELECT COUNT(*) AS c ${fromSql} ${where}`).get(...params) as unknown as { c: number }
  return Number(row.c)
}

function mapRows(rows: unknown[]) {
  return (rows as PoemRow[]).map(mapPoemRow)
}

function pageResponse(data: Poem[], page: number, pageSize: number, total: number): PoemListResponse {
  return {
    data,
    pagination: {
      page,
      page_size: pageSize,
      total,
      total_pages: Math.max(Math.ceil(total / pageSize), 1),
      has_next_page: page * pageSize < total,
    },
  }
}

export interface ListPoemsOptions {
  filter?: PoemFilter
  after?: string
  page?: unknown
  pageSize?: unknown
  q?: string
  scope?: 'all' | 'title' | 'content'
}

/** 诗词列表：无关键词走游标分页，有关键词切换为页码分页 */
export function listPoems(lang: PoetryLang, options: ListPoemsOptions): PoemListResponse {
  const keyword = normalizeKeyword(options.q)
  if (keyword) {
    return searchPoems(lang, {
      q: keyword,
      scope: options.scope && ['all', 'title', 'content'].includes(options.scope) ? options.scope : 'all',
      includeAuthor: false,
      filter: options.filter,
      page: options.page,
      pageSize: options.pageSize ?? 24,
    })
  }

  const db = getPoetryDb()
  const fromSql = poemFromClause(lang)
  const { conditions, params } = buildPoemFilter(lang, options.filter ?? {})
  const baseCount = countWithWhere(minimalFromClause(lang), conditions, params)

  if (options.after) {
    const afterId = decodePoemCursor(options.after)
    if (afterId === null) throw invalidQuery('翻页参数无效')
    conditions.push('p.id > ?')
    params.push(afterId)
  }

  const pageSize = parsePageSize(options.pageSize, 24, 100)
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''
  const rows = db.prepare(`
    SELECT ${POEM_COLUMNS} ${fromSql}
    ${where}
    ORDER BY p.id ASC
    LIMIT ?
  `).all(...params, pageSize + 1)

  const hasNextPage = rows.length > pageSize
  const data = mapRows(rows.slice(0, pageSize))
  const lastId = data.length ? data[data.length - 1]!.id : null
  return {
    data,
    pagination: {
      page_size: pageSize,
      total: baseCount,
      total_pages: Math.ceil(baseCount / pageSize),
      has_next_page: hasNextPage,
      next_cursor: hasNextPage && lastId ? encodePoemCursor(lastId) : undefined,
    },
  }
}

export interface SearchPoemsOptions {
  q: string
  scope?: SearchScope
  includeAuthor?: boolean
  filter?: PoemFilter
  page?: unknown
  pageSize?: unknown
}

/** 关键词检索：标题/正文/作者加权排序，支持简繁与任意筛选组合 */
export function searchPoems(lang: PoetryLang, options: SearchPoemsOptions): PoemListResponse {
  const q = normalizeKeyword(options.q)
  if (!q) throw invalidQuery('请输入要搜索的关键词')

  const scope: SearchScope = options.scope && ['all', 'title', 'content', 'author'].includes(options.scope)
    ? options.scope
    : 'all'
  const page = parsePage(options.page, 1)
  const pageSize = parsePageSize(options.pageSize, 20, 50)
  const db = getPoetryDb()
  const s = tableSuffix(lang)
  const { conditions, params: filterParams } = buildPoemFilter(lang, options.filter ?? {})
  const escaped = escapeLike(q)
  const like = `%${escaped}%`
  const offset = (page - 1) * pageSize

  // 正文检索：≥3 字走 FTS5（只查正文列），1–2 字用 LIKE
  if (scope === 'content') {
    const useFts = isLongKeyword(q)
    const fromSql = useFts ? ftsFromClause(lang) : poemFromClause(lang)
    const countFrom = useFts ? ftsCountFromClause(lang) : minimalFromClause(lang)
    const matchCond = useFts ? `${ftsTable(lang)} MATCH ?` : "p.content LIKE ? ESCAPE '\\'"
    const matchParam = useFts ? `content_text : ${ftsPhrase(tokenizeKeyword(q))}` : like
    const whereConds = [matchCond, ...conditions]
    const whereParams = [matchParam, ...filterParams]
    const total = countWithWhere(countFrom, whereConds, whereParams, MAX_SEARCH_RESULTS)
    const data = offset >= total
      ? []
      : mapRows(db.prepare(`
          SELECT ${POEM_COLUMNS} ${fromSql}
          WHERE ${whereConds.join(' AND ')}
          ORDER BY p.id ASC
          LIMIT ? OFFSET ?
        `).all(...whereParams, pageSize, offset))

    return pageResponse(data, page, pageSize, total)
  }

  // 作者检索：从作者表出发，避免全表扫描诗词
  if (scope === 'author') {
    const fromSql = authorFromClause(lang)
    const { sql: scoreSql, params: scoreParams } = buildAuthorScore(q)
    const whereConds = ["a.name LIKE ? ESCAPE '\\'", ...conditions]
    const whereParams = [like, ...filterParams]
    const total = countWithWhere(fromSql, whereConds, whereParams, MAX_SEARCH_RESULTS)
    const data = offset >= total
      ? []
      : mapRows(db.prepare(`
          SELECT ${POEM_COLUMNS}, ${scoreSql} AS score ${fromSql}
          WHERE ${whereConds.join(' AND ')}
          ORDER BY score DESC, p.id ASC
          LIMIT ? OFFSET ?
        `).all(...scoreParams, ...whereParams, pageSize, offset))

    return pageResponse(data, page, pageSize, total)
  }

  // 标题检索：≥3 字走 FTS5 标题列，1–2 字用 LIKE
  if (scope === 'title') {
    const { sql: scoreSql, params: scoreParams } = buildTitleScore(q)
    if (isLongKeyword(q)) {
      const fromSql = ftsFromClause(lang)
      const whereConds = [`${ftsTable(lang)} MATCH ?`, ...conditions]
      const whereParams = [`title : ${ftsPhrase(tokenizeKeyword(q))}`, ...filterParams]
      const total = countWithWhere(ftsCountFromClause(lang), whereConds, whereParams, MAX_SEARCH_RESULTS)
      const data = offset >= total
        ? []
        : mapRows(db.prepare(`
            SELECT ${POEM_COLUMNS}, ${scoreSql} AS score ${fromSql}
            WHERE ${whereConds.join(' AND ')}
            ORDER BY score DESC, p.id ASC
            LIMIT ? OFFSET ?
          `).all(...scoreParams, ...whereParams, pageSize, offset))
      return pageResponse(data, page, pageSize, total)
    }

    const fromSql = poemFromClause(lang)
    const whereConds = ["p.title LIKE ? ESCAPE '\\'", ...conditions]
    const whereParams = [like, ...filterParams]
    const total = countWithWhere(minimalFromClause(lang), whereConds, whereParams, MAX_SEARCH_RESULTS)
    const data = offset >= total
      ? []
      : mapRows(db.prepare(`
          SELECT ${POEM_COLUMNS}, ${scoreSql} AS score ${fromSql}
          WHERE ${whereConds.join(' AND ')}
          ORDER BY score DESC, p.id ASC
          LIMIT ? OFFSET ?
        `).all(...scoreParams, ...whereParams, pageSize, offset))

    return pageResponse(data, page, pageSize, total)
  }

  // 全文（all）：标题 + 正文 +（可选）作者名
  const includeAuthor = Boolean(options.includeAuthor)
  const { sql: scoreSql, params: scoreParams } = buildScore(q, includeAuthor)
  const tokens = tokenizeKeyword(q)
  const useFts = isLongKeyword(q)

  if (useFts) {
    const ftsQuery = ftsPhrase(tokens)
    const ftsWhere = [`${ftsTable(lang)} MATCH ?`, ...conditions]
    const ftsParams = [ftsQuery, ...filterParams]
    const ftsSelect = `
      SELECT ${POEM_COLUMNS}, ${scoreSql} AS score,
        bm25(${ftsTable(lang)}, 10.0, 1.0) AS rank, 0 AS src
      ${ftsFromClause(lang)}
      WHERE ${ftsWhere.join(' AND ')}
    `
    const ftsSelectParams = [...scoreParams, ...ftsParams]

    if (!includeAuthor) {
      const total = countWithWhere(ftsCountFromClause(lang), ftsWhere, ftsParams, MAX_SEARCH_RESULTS)
      const data = offset >= total
        ? []
        : mapRows(db.prepare(`
            ${ftsSelect}
            ORDER BY score DESC, rank ASC, p.id ASC
            LIMIT ? OFFSET ?
          `).all(...ftsSelectParams, pageSize, offset))
      return pageResponse(data, page, pageSize, total)
    }

    const authorWhere = [
      "a.name LIKE ? ESCAPE '\\'",
      ...conditions,
      `p.id NOT IN (SELECT rowid FROM ${ftsTable(lang)} WHERE ${ftsTable(lang)} MATCH ?)`,
    ]
    const authorWhereParams = [like, ...filterParams, ftsQuery]
    const authorSelectFrom = authorFromClause(lang)
    const authorSelect = `
      SELECT ${POEM_COLUMNS}, ${scoreSql} AS score, 0 AS rank, 1 AS src
      ${authorSelectFrom}
      WHERE ${authorWhere.join(' AND ')}
    `
    const authorSelectParams = [...scoreParams, ...authorWhereParams]

    // 作者分支已排除 FTS 命中的诗，两个集合互不重叠，可分别计数避免 UNION 物化开销
    const ftsTotal = countWithWhere(ftsCountFromClause(lang), ftsWhere, ftsParams, MAX_SEARCH_RESULTS)
    const authorTotal = ftsTotal >= MAX_SEARCH_RESULTS
      ? 0
      : countWithWhere(authorFromClause(lang, false), authorWhere, authorWhereParams, MAX_SEARCH_RESULTS - ftsTotal)
    const total = Math.min(MAX_SEARCH_RESULTS, ftsTotal + authorTotal)
    const data = offset >= total
      ? []
      : mapRows(db.prepare(`
          SELECT * FROM (
            ${ftsSelect}
            UNION ALL
            ${authorSelect}
          )
          ORDER BY score DESC, rank ASC, id ASC
          LIMIT ? OFFSET ?
        `).all(...ftsSelectParams, ...authorSelectParams, pageSize, offset))
    return pageResponse(data, page, pageSize, total)
  }

  // 1–2 字关键词或含空格关键词：LIKE 兜底 + 分级权重
  const fromSql = poemFromClause(lang)
  const matchConds = includeAuthor
    ? [`(p.title LIKE ? ESCAPE '\\' OR p.content LIKE ? ESCAPE '\\' OR p.author_id IN (SELECT id FROM authors_${s} WHERE name LIKE ? ESCAPE '\\'))`]
    : ["(p.title LIKE ? ESCAPE '\\' OR p.content LIKE ? ESCAPE '\\')"]
  const matchParams = includeAuthor ? [like, like, like] : [like, like]
  const whereConds = [...matchConds, ...conditions]
  const whereParams = [...matchParams, ...filterParams]
  const total = countWithWhere(minimalFromClause(lang), whereConds, whereParams, MAX_SEARCH_RESULTS)
  const data = offset >= total
    ? []
    : mapRows(db.prepare(`
        SELECT ${POEM_COLUMNS}, ${scoreSql} AS score ${fromSql}
        WHERE ${whereConds.join(' AND ')}
        ORDER BY score DESC, p.id ASC
        LIMIT ? OFFSET ?
      `).all(...scoreParams, ...whereParams, pageSize, offset))
  return pageResponse(data, page, pageSize, total)
}

export function getPoemById(lang: PoetryLang, id: number): Poem | null {
  if (!Number.isInteger(id) || id <= 0) return null
  const row = getPoetryDb().prepare(`
    SELECT ${POEM_COLUMNS} ${poemFromClause(lang)}
    WHERE p.id = ?
    LIMIT 1
  `).get(id) as unknown as PoemRow | undefined
  return row ? mapPoemRow(row) : null
}

export function listDynasties(lang: PoetryLang): DynastyWithStats[] {
  const s = tableSuffix(lang)
  const rows = getPoetryDb().prepare(`
    SELECT d.id, d.name, d.name_en, d.start_year, d.end_year,
      (SELECT COUNT(*) FROM poems_${s} p WHERE p.dynasty_id = d.id) AS poem_count,
      (SELECT COUNT(*) FROM authors_${s} a WHERE a.dynasty_id = d.id AND a.poem_count > 0) AS author_count
    FROM dynasties_${s} d
    ORDER BY d.id ASC
  `).all() as unknown as DynastyWithStats[]
  return rows.map(row => ({
    id: Number(row.id),
    name: row.name,
    name_en: row.name_en ?? null,
    start_year: row.start_year ?? null,
    end_year: row.end_year ?? null,
    poem_count: Number(row.poem_count),
    author_count: Number(row.author_count),
  }))
}

export function listDynastyResponse(lang: PoetryLang): DynastyListResponse {
  return { data: listDynasties(lang) }
}

export function listTypes(lang: PoetryLang): PoetryTypeWithStats[] {
  const s = tableSuffix(lang)
  const rows = getPoetryDb().prepare(`
    SELECT t.id, t.name, t.category, t.lines, t.chars_per_line, t.description,
      (SELECT COUNT(*) FROM poems_${s} p WHERE p.type_id = t.id) AS poem_count
    FROM poetry_types_${s} t
    ORDER BY t.id ASC
  `).all() as unknown as PoetryTypeWithStats[]
  return rows.map(row => ({
    id: Number(row.id),
    name: row.name,
    category: row.category,
    lines: row.lines ?? null,
    chars_per_line: row.chars_per_line ?? null,
    description: row.description ?? null,
    poem_count: Number(row.poem_count),
  }))
}

export function listTypeResponse(lang: PoetryLang): PoetryTypeListResponse {
  return { data: listTypes(lang) }
}

export function getStatistics(lang: PoetryLang): Statistics {
  const s = tableSuffix(lang)
  const db = getPoetryDb()
  const poemCount = (db.prepare(`SELECT COUNT(*) AS c FROM poems_${s}`).get() as unknown as { c: number }).c
  const authorCount = (db.prepare(`SELECT COUNT(*) AS c FROM authors_${s}`).get() as unknown as { c: number }).c
  const dynastyCount = (db.prepare(`SELECT COUNT(*) AS c FROM dynasties_${s}`).get() as unknown as { c: number }).c
  return {
    total_poems: Number(poemCount),
    total_authors: Number(authorCount),
    total_dynasties: Number(dynastyCount),
    poems_by_dynasty: listDynasties(lang),
    poems_by_type: listTypes(lang),
  }
}

export function listAuthors(lang: PoetryLang, options: {
  q?: string
  dynasty?: string
  dynastyId?: string | number
  page?: unknown
  pageSize?: unknown
} = {}): AuthorListResponse {
  const db = getPoetryDb()
  const s = tableSuffix(lang)
  const page = parsePage(options.page, 1)
  const pageSize = parsePageSize(options.pageSize, 24, 50)
  const q = typeof options.q === 'string' ? options.q.trim().slice(0, 40) : ''
  const conditions = ['a.poem_count > 0']
  const params: (string | number)[] = []
  const dynastyId = Number(options.dynastyId)
  if (Number.isInteger(dynastyId) && dynastyId > 0) {
    conditions.push('a.dynasty_id = ?')
    params.push(dynastyId)
  } else if (options.dynasty) {
    conditions.push('d.name = ?')
    params.push(options.dynasty)
  }

  let matchCond = ''
  const matchParams: string[] = []
  if (q) {
    matchCond = "AND a.name LIKE ? ESCAPE '\\'"
    matchParams.push(`%${escapeLike(q)}%`)
  }

  const fromSql = `
    FROM authors_${s} a
    LEFT JOIN dynasties_${s} d ON d.id = a.dynasty_id
  `
  const whereSql = `WHERE ${conditions.join(' AND ')} ${matchCond}`
  const totalRow = db.prepare(`SELECT COUNT(*) AS c ${fromSql} ${whereSql}`).get(...params, ...matchParams) as unknown as { c: number }
  const total = Number(totalRow.c)

  // 有 q 时：完全匹配 > 前缀 > 包含，再按存诗数；无 q 直接按存诗数
  const scoreSql = q
    ? `CASE WHEN a.name = ? THEN 0 WHEN a.name LIKE ? ESCAPE '\\' THEN 1 ELSE 2 END AS score`
    : '0 AS score'
  const scoreParams = q ? [q, `${escapeLike(q)}%`] : []
  const rows = db.prepare(`
    SELECT a.id, a.name, a.poem_count, d.name AS dynasty, ${scoreSql}
    ${fromSql}
    ${whereSql}
    ORDER BY ${q ? 'score ASC,' : ''} a.poem_count DESC, a.id ASC
    LIMIT ? OFFSET ?
  `).all(...scoreParams, ...params, ...matchParams, pageSize, (page - 1) * pageSize) as unknown as {
    id: number
    name: string
    poem_count: number
    dynasty: string | null
  }[]

  const data: AuthorWithStats[] = rows.map(row => ({
    id: Number(row.id),
    name: row.name,
    dynasty: row.dynasty ?? null,
    poem_count: Number(row.poem_count),
  }))

  return {
    data,
    pagination: {
      page,
      page_size: pageSize,
      total,
      total_pages: Math.max(Math.ceil(total / pageSize), 1),
      has_next_page: page * pageSize < total,
    },
  }
}

export function getAuthorDetail(lang: PoetryLang, id: number): AuthorDetailResponse {
  if (!Number.isInteger(id) || id <= 0) {
    throw invalidQuery('作者编号不正确')
  }
  const s = tableSuffix(lang)
  const row = getPoetryDb().prepare(`
    SELECT a.id, a.name, d.name AS dynasty, a.description
    FROM authors_${s} a
    LEFT JOIN dynasties_${s} d ON d.id = a.dynasty_id
    WHERE a.id = ?
    LIMIT 1
  `).get(id) as unknown as { id: number; name: string; dynasty: string | null; description: string | null } | undefined
  if (!row) {
    throw createError({ statusCode: 404, statusMessage: '没有找到该作者', message: '没有找到该作者' })
  }
  return {
    data: {
      id: Number(row.id),
      name: row.name,
      dynasty: row.dynasty ?? null,
      description: row.description ?? null,
    },
  }
}

/** 获取诗词总数（用于 sitemap 分片） */
export function getPoemSitemapCount(lang: PoetryLang): number {
  const s = tableSuffix(lang)
  const row = getPoetryDb().prepare(`SELECT COUNT(*) AS c FROM poems_${s}`).get() as unknown as { c: number }
  return Number(row.c)
}

/** 按 id 顺序分页获取诗词 id（用于 sitemap 分片） */
export function listPoemIdsForSitemap(lang: PoetryLang, offset: number, limit: number): number[] {
  const s = tableSuffix(lang)
  const rows = getPoetryDb()
    .prepare(`SELECT id FROM poems_${s} ORDER BY id LIMIT ? OFFSET ?`)
    .all(limit, offset) as unknown as { id: number }[]
  return rows.map(row => Number(row.id))
}

/** 获取可用于 sitemap 的全部作者（按 id 排序） */
export function listAllAuthorsForSitemap(lang: PoetryLang): { id: number; name: string }[] {
  const s = tableSuffix(lang)
  const rows = getPoetryDb().prepare(`
    SELECT id, name FROM authors_${s}
    WHERE poem_count > 0
    ORDER BY id ASC
  `).all() as unknown as { id: number; name: string }[]
  return rows.map(row => ({ id: Number(row.id), name: row.name }))
}

export interface RandomPoemOptions {
  filter?: PoemFilter
  char?: string
}

export function getRandomPoem(lang: PoetryLang, options: RandomPoemOptions = {}): Poem | null {
  const db = getPoetryDb()
  const fromSql = poemFromClause(lang)
  const { conditions, params } = buildPoemFilter(lang, options.filter ?? {})
  const char = typeof options.char === 'string' ? options.char.trim().slice(0, 1) : ''
  if (char) {
    conditions.push("p.content LIKE ? ESCAPE '\\'")
    params.push(`%${escapeLike(char)}%`)
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''
    const row = db.prepare(`
      SELECT ${POEM_COLUMNS} ${fromSql}
      ${where}
      ORDER BY RANDOM()
      LIMIT 1
    `).get(...params) as unknown as PoemRow | undefined
    return row ? mapPoemRow(row) : null
  }

  const total = countWithWhere(minimalFromClause(lang), conditions, params)
  if (total <= 0) return null
  const offset = Math.floor(Math.random() * total)
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''
  const row = db.prepare(`
    SELECT ${POEM_COLUMNS} ${fromSql}
    ${where}
    ORDER BY p.id ASC
    LIMIT 1 OFFSET ?
  `).get(...params, offset) as unknown as PoemRow | undefined
  return row ? mapPoemRow(row) : null
}
