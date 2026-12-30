import type { DynastyListResponse } from '#shared/types/poetry'
import { normalizePoetryLang } from '../../utils/poemDb'
import { listDynastyResponse } from '../../utils/poemRepository'
import { pickQuery, poetryCacheKey } from '../../utils/poetryApi'

export default cachedEventHandler(
  (event): DynastyListResponse => {
    const query = pickQuery(event, ['lang'])
    return listDynastyResponse(normalizePoetryLang(query.lang))
  },
  {
    maxAge: 60 * 60,
    swr: true,
    name: 'poetry-dynasties',
    getKey: poetryCacheKey,
  },
)
