import type { PoetryTypeListResponse } from '#shared/types/poetry'
import { normalizePoetryLang } from '../../utils/poemDb'
import { listTypeResponse } from '../../utils/poemRepository'
import { pickQuery, poetryCacheKey } from '../../utils/poetryApi'

export default cachedEventHandler(
  (event): PoetryTypeListResponse => {
    const query = pickQuery(event, ['lang'])
    return listTypeResponse(normalizePoetryLang(query.lang))
  },
  {
    maxAge: 60 * 60,
    swr: true,
    name: 'poetry-types',
    getKey: poetryCacheKey,
  },
)
