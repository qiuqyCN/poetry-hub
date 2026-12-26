import type { PoemListResponse } from '#shared/types/poetry'

const ALLOWED = ['page', 'page_size', 'after', 'author', 'author_id', 'dynasty', 'dynasty_id', 'type_id', 'type_name', 'lang']

export default cachedEventHandler(
  async (event) => {
    const query = pickQuery(event, ALLOWED)
    // 上游的体裁参数名为 type，这里保留 type_name 作为对外名称
    if (query.type_name) {
      query.type = query.type_name
      delete query.type_name
    }
    return poetryFetch<PoemListResponse>('/poems', query)
  },
  {
    maxAge: 60 * 10,
    swr: true,
    name: 'poetry-poems',
    getKey: poetryCacheKey,
  },
)
