import type { Poem } from '#shared/types/poetry'
import type { H3Event } from 'h3'
import { createError } from 'h3'

const MAX_LINES = 2000
const MAX_LINE_LENGTH = 600

function invalid(message = '诗词数据无效') {
  return createError({ statusCode: 400, statusMessage: message, message })
}

/** 校验并收敛前端提交的诗词快照，防止超大或畸形数据入库 */
export function parsePoemSnapshot(input: unknown): Poem {
  if (!input || typeof input !== 'object') throw invalid()
  const raw = input as Record<string, unknown>

  const id = Math.floor(Number(raw.id))
  if (!Number.isSafeInteger(id) || id <= 0) throw invalid('诗词编号无效')

  const title = typeof raw.title === 'string' ? raw.title.trim().slice(0, 200) : ''
  if (!title) throw invalid('诗词标题无效')

  const content = Array.isArray(raw.content)
    ? raw.content
        .filter((line): line is string => typeof line === 'string')
        .map(line => line.slice(0, MAX_LINE_LENGTH))
        .slice(0, MAX_LINES)
    : []
  if (!content.length) throw invalid('诗词正文无效')

  const rawAuthor = raw.author as Record<string, unknown> | null | undefined
  const author = rawAuthor && typeof rawAuthor === 'object' && typeof rawAuthor.name === 'string' && rawAuthor.name.trim()
    ? { id: Number(rawAuthor.id) || 0, name: rawAuthor.name.trim().slice(0, 80) }
    : null

  const rawDynasty = raw.dynasty as Record<string, unknown> | null | undefined
  const dynasty = rawDynasty && typeof rawDynasty === 'object' && typeof rawDynasty.name === 'string' && rawDynasty.name.trim()
    ? {
        id: Number(rawDynasty.id) || 0,
        name: rawDynasty.name.trim().slice(0, 40),
        start_year: typeof rawDynasty.start_year === 'number' ? rawDynasty.start_year : null,
        end_year: typeof rawDynasty.end_year === 'number' ? rawDynasty.end_year : null,
      }
    : null

  const rawType = raw.type as Record<string, unknown> | null | undefined
  const type = rawType && typeof rawType === 'object' && typeof rawType.name === 'string' && rawType.name.trim()
    ? {
        id: Number(rawType.id) || 0,
        name: rawType.name.trim().slice(0, 40),
        category: typeof rawType.category === 'string' ? rawType.category.slice(0, 40) : '',
        description: typeof rawType.description === 'string' ? rawType.description.slice(0, 200) : null,
      }
    : null

  return { id, title, content, author, dynasty, type }
}

export function getPaging(event: H3Event, defaultSize = 12) {
  const query = getQuery(event)
  const page = Math.max(Math.floor(Number(query.page)) || 1, 1)
  const pageSize = Math.min(Math.max(Math.floor(Number(query.page_size)) || defaultSize, 1), 50)
  return { page, pageSize, offset: (page - 1) * pageSize }
}

export function pagingMeta(page: number, pageSize: number, total: number) {
  return {
    page,
    page_size: pageSize,
    total,
    total_pages: Math.max(Math.ceil(total / pageSize), 1),
  }
}
