import type { PoetryTypeListResponse } from '#shared/types/poetry'

export default cachedEventHandler(
  async (event) => poetryFetch<PoetryTypeListResponse>('/types', pickQuery(event, ['lang'])),
  {
    maxAge: 60 * 60,
    swr: true,
    name: 'poetry-types',
    getKey: poetryCacheKey,
  },
)
