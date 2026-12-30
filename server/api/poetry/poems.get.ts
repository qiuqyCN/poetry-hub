import type { PoemListResponse } from '#shared/types/poetry'
import { normalizePoetryLang } from '../../utils/poemDb'
import { listPoems } from '../../utils/poemRepository'
import { pickQuery, poemFilterFromQuery, poetryCacheKey } from '../../utils/poetryApi'

const ALLOWED = [
  'page',
  'page_size',
  'after',
  'q',
  'scope',
  'author',
  'author_id',
  'dynasty',
  'dynasty_id',
  'type_id',
  'type_name',
  'lang',
]

export default cachedEventHandler(
  async (event): Promise<PoemListResponse> => {
    const query = pickQuery(event, ALLOWED)
    const lang = normalizePoetryLang(query.lang)
    const scope = query.scope && ['all', 'title', 'content'].includes(query.scope)
      ? query.scope as 'all' | 'title' | 'content'
      : 'all'
    return listPoems(lang, {
      filter: poemFilterFromQuery(query),
      after: query.after,
      page: query.page,
      pageSize: query.page_size,
      q: query.q,
      scope,
    })
  },
  {
    maxAge: 60 * 10,
    swr: true,
    name: 'poetry-poems',
    getKey: poetryCacheKey,
  },
)
