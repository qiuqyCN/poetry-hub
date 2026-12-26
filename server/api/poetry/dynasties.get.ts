import type { DynastyListResponse } from '#shared/types/poetry'

export default cachedEventHandler(
  async (event) => poetryFetch<DynastyListResponse>('/dynasties', pickQuery(event, ['lang'])),
  {
    maxAge: 60 * 60,
    swr: true,
    name: 'poetry-dynasties',
    getKey: poetryCacheKey,
  },
)
