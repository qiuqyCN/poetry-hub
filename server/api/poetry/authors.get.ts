import type { AuthorListResponse } from '#shared/types/poetry'

export default cachedEventHandler(
  async (event) => poetryFetch<AuthorListResponse>('/authors', pickQuery(event, ['page', 'page_size', 'lang'])),
  {
    maxAge: 60 * 60,
    swr: true,
    name: 'poetry-authors',
    getKey: poetryCacheKey,
  },
)
