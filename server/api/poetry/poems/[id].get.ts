import type { PoemResponse } from '#shared/types/poetry'
import { normalizePoetryLang } from '../../../utils/poemDb'
import { getPoemById } from '../../../utils/poemRepository'
import { pickQuery, poetryCacheKey } from '../../../utils/poetryApi'

export default cachedEventHandler(
  (event): PoemResponse => {
    const id = getRouterParam(event, 'id')
    if (!id || !/^\d+$/.test(id)) {
      throw createError({ statusCode: 400, statusMessage: '诗词编号不正确', message: '诗词编号不正确' })
    }
    const query = pickQuery(event, ['lang'])
    const poem = getPoemById(normalizePoetryLang(query.lang), Number(id))
    if (!poem) {
      throw createError({ statusCode: 404, statusMessage: '没有找到这首诗', message: '没有找到这首诗' })
    }
    return { data: poem }
  },
  {
    maxAge: 60 * 60,
    swr: true,
    name: 'poetry-poem',
    getKey: poetryCacheKey,
  },
)
