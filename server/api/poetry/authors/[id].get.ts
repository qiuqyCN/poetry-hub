import type { AuthorDetailResponse } from '#shared/types/poetry'

export default cachedEventHandler(
  async (event) => {
    const id = getRouterParam(event, 'id')
    if (!id || !/^\d+$/.test(id)) {
      throw createError({ statusCode: 400, statusMessage: '作者编号不正确' })
    }
    return poetryFetch<AuthorDetailResponse>(`/authors/${id}`, pickQuery(event, ['lang']))
  },
  {
    maxAge: 60 * 60,
    swr: true,
    name: 'poetry-author',
    getKey: poetryCacheKey,
  },
)
