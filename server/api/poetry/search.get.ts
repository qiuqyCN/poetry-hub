import type { PoemListResponse } from '#shared/types/poetry'

const ALLOWED = ['q', 'type', 'page', 'page_size', 'dynasty', 'dynasty_id', 'lang']

export default cachedEventHandler(
  async (event) => {
    const query = pickQuery(event, ALLOWED)
    if (!query.q) {
      throw createError({ statusCode: 400, statusMessage: '请输入要搜索的关键词' })
    }
    return poetryFetch<PoemListResponse>('/poems/search', query)
  },
  {
    maxAge: 60 * 10,
    swr: true,
    name: 'poetry-search',
    getKey: poetryCacheKey,
  },
)
