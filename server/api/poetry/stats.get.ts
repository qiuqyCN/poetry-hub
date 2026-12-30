import type { StatisticsResponse } from '#shared/types/poetry'
import { normalizePoetryLang } from '../../utils/poemDb'
import { getStatistics } from '../../utils/poemRepository'

export default cachedEventHandler(
  (event): StatisticsResponse => {
    const lang = normalizePoetryLang(getQuery(event).lang)
    return { data: getStatistics(lang) }
  },
  {
    maxAge: 60 * 60,
    swr: true,
    name: 'poetry-stats',
    getKey: (event) => `stats:${normalizePoetryLang(getQuery(event).lang)}`,
  },
)
