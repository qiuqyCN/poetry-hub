import type { PoemListResponse, SearchScope } from '#shared/types/poetry'
import { normalizePoetryLang } from '../../utils/poemDb'
import { searchPoems } from '../../utils/poemRepository'
import { pickQuery, poetryCacheKey } from '../../utils/poetryApi'

const ALLOWED = ['q', 'type', 'page', 'page_size', 'dynasty', 'dynasty_id', 'lang']
const SCOPES: SearchScope[] = ['all', 'title', 'content', 'author']

export default cachedEventHandler(
  async (event): Promise<PoemListResponse> => {
    const query = pickQuery(event, ALLOWED)
    if (!query.q) {
      throw createError({ statusCode: 400, statusMessage: '请输入要搜索的关键词', message: '请输入要搜索的关键词' })
    }
    const scope = SCOPES.includes(query.type as SearchScope) ? query.type as SearchScope : 'all'
    return searchPoems(normalizePoetryLang(query.lang), {
      q: query.q,
      scope,
      includeAuthor: scope === 'all',
      filter: {
        dynasty: query.dynasty || undefined,
        dynastyId: query.dynasty_id || undefined,
      },
      page: query.page,
      pageSize: query.page_size,
    })
  },
  {
    maxAge: 60 * 10,
    swr: true,
    name: 'poetry-search',
    getKey: poetryCacheKey,
  },
)
