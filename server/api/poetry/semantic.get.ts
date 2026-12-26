import type { PoemListResponse } from '#shared/types/poetry'

const ALLOWED = ['q', 'limit', 'lang']

export default cachedEventHandler(
  async (event) => {
    const query = pickQuery(event, ALLOWED)
    if (!query.q) {
      throw createError({ statusCode: 400, statusMessage: '请描述你想找的意境' })
    }
    return poetryFetch<PoemListResponse>('/poems/semantic', query)
  },
  {
    maxAge: 60 * 30,
    swr: true,
    name: 'poetry-semantic',
    getKey: poetryCacheKey,
  },
)
