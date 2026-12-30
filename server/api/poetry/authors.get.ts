import type { AuthorListResponse } from '#shared/types/poetry'
import { normalizePoetryLang } from '../../utils/poemDb'
import { listAuthors } from '../../utils/poemRepository'
import { pickQuery, poetryCacheKey } from '../../utils/poetryApi'

const ALLOWED = ['q', 'dynasty', 'dynasty_id', 'page', 'page_size', 'lang']

export default cachedEventHandler(
  (event): AuthorListResponse => {
    const query = pickQuery(event, ALLOWED)
    return listAuthors(normalizePoetryLang(query.lang), {
      q: query.q,
      dynasty: query.dynasty,
      dynastyId: query.dynasty_id,
      page: query.page,
      pageSize: query.page_size,
    })
  },
  {
    maxAge: 60 * 5,
    swr: true,
    name: 'poetry-authors',
    getKey: poetryCacheKey,
  },
)
