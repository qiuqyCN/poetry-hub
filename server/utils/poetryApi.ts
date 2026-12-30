import type { H3Event } from 'h3'
import type { PoemFilter } from './poemDb'

/** 带查询串的缓存键，避免不同筛选条件串用同一份缓存 */
export function poetryCacheKey(event: H3Event): string {
  const url = getRequestURL(event)
  return `${url.pathname}${url.search}`
}

/** 只保留白名单内的非空查询参数 */
export function pickQuery(event: H3Event, keys: string[]): Record<string, string> {
  const query = getQuery(event)
  const result: Record<string, string> = {}
  for (const key of keys) {
    const value = query[key]
    if (typeof value === 'string' && value.trim() !== '') result[key] = value.trim()
  }
  return result
}

/** 从查询参数提取统一的诗词筛选条件 */
export function poemFilterFromQuery(query: Record<string, string>): PoemFilter {
  return {
    dynasty: query.dynasty || undefined,
    dynastyId: query.dynasty_id || undefined,
    typeName: query.type_name || undefined,
    typeId: query.type_id || undefined,
    author: query.author || undefined,
    authorId: query.author_id || undefined,
  }
}
