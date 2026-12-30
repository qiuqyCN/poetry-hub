import type { AuthorDetailResponse } from '#shared/types/poetry'
import { normalizePoetryLang } from '../../../utils/poemDb'
import { getAuthorDetail } from '../../../utils/poemRepository'
import { pickQuery, poetryCacheKey } from '../../../utils/poetryApi'

export default cachedEventHandler(
  (event): AuthorDetailResponse => {
    const id = getRouterParam(event, 'id')
    if (!id || !/^\d+$/.test(id)) {
      throw createError({ statusCode: 400, statusMessage: '作者编号不正确', message: '作者编号不正确' })
    }
    const query = pickQuery(event, ['lang'])
    return getAuthorDetail(normalizePoetryLang(query.lang), Number(id))
  },
  {
    maxAge: 60 * 60,
    swr: true,
    name: 'poetry-author',
    getKey: poetryCacheKey,
  },
)
