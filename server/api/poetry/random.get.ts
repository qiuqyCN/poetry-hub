import type { PoemResponse } from '#shared/types/poetry'
import { normalizePoetryLang } from '../../utils/poemDb'
import { getRandomPoem } from '../../utils/poemRepository'
import { pickQuery, poemFilterFromQuery } from '../../utils/poetryApi'

const ALLOWED = ['char', 'author', 'author_id', 'dynasty', 'dynasty_id', 'type_id', 'type_name', 'lang']

export default defineEventHandler((event): PoemResponse => {
  setHeader(event, 'cache-control', 'no-store')
  const query = pickQuery(event, ALLOWED)
  const poem = getRandomPoem(normalizePoetryLang(query.lang), {
    filter: poemFilterFromQuery(query),
    char: query.char,
  })
  if (!poem) {
    throw createError({
      statusCode: 404,
      statusMessage: '没有找到符合条件的诗词',
      message: '没有找到符合条件的诗词',
    })
  }
  return { data: poem }
})
