import type { H3Event } from 'h3'

const BASE = (process.env.POETRY_API_BASE || 'http://127.0.0.1:1279').replace(/\/+$/, '')

/**
 * 转发到 Go 诗词服务。上游异常统一转换为中文提示，不向前端暴露内部细节。
 */
export async function poetryFetch<T>(path: string, query?: Record<string, unknown>): Promise<T> {
  try {
    return await $fetch<T>(`${BASE}/api/v1${path}`, {
      query,
      timeout: 10_000,
      retry: 0,
    })
  } catch (error) {
    const status = (error as { response?: { status?: number } })?.response?.status
    if (status === 404) {
      throw createError({ statusCode: 404, statusMessage: '没有找到相关内容' })
    }
    if (status === 429) {
      throw createError({ statusCode: 429, statusMessage: '请求过于频繁，请稍后再试' })
    }
    console.error('[poetry-api]', path, error instanceof Error ? error.message : error)
    throw createError({ statusCode: 502, statusMessage: '诗词服务暂时不可用，请稍后再试' })
  }
}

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
